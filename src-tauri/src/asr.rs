use crate::models;
use crate::typer;
use serde::Serialize;
use std::fs;
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tinyasr::{Event, Files, Models, Session, Word};

#[derive(Clone, Serialize)]
pub struct CaptionUpdate {
    pub text: String,
    pub is_final: bool,
    pub lang: String,
}

pub struct AsrEngine {
    pub active_pack: Mutex<String>,
    pub selected_lang: Mutex<String>, // "auto" or explicit e.g. "fa", "en"
    pub auto_type: AtomicBool,
    pub voice_commands: AtomicBool,
    pub history: Mutex<Vec<String>>,
    loaded_pack: Mutex<Option<(String, Arc<Models>, Vec<u8>)>>,
}

impl AsrEngine {
    pub fn new() -> Self {
        Self {
            active_pack: Mutex::new("en-fa".to_string()),
            selected_lang: Mutex::new("auto".to_string()),
            auto_type: AtomicBool::new(true),
            voice_commands: AtomicBool::new(true),
            history: Mutex::new(Vec::new()),
            loaded_pack: Mutex::new(None),
        }
    }

    pub fn ensure_loaded(
        &self,
        app: &AppHandle,
        pack_id: &str,
    ) -> Result<(Arc<Models>, Vec<u8>), String> {
        {
            let guard = self.loaded_pack.lock().map_err(|e| e.to_string())?;
            if let Some((ref id, ref models, ref vad)) = *guard {
                if id == pack_id {
                    return Ok((Arc::clone(models), vad.clone()));
                }
            }
        }

        let (vad_path, _lid_path) = models::ensure_core_assets(app)?;
        let asr_path = models::models_dir().join(format!("{pack_id}.tzf"));
        if !asr_path.exists() {
            return Err(format!("Model pack '{pack_id}' is not downloaded yet."));
        }

        let asr_bytes = fs::read(&asr_path).map_err(|e| format!("Read ASR model: {e}"))?;
        let vad_bytes = fs::read(&vad_path).map_err(|e| format!("Read VAD model: {e}"))?;

        let models = Models::load(Files {
            asr: &asr_bytes,
            vad: &vad_bytes,
        })
        .map_err(|e| format!("TinyASR load error: {e}"))?;

        let models_arc = Arc::new(models);
        {
            let mut guard = self.loaded_pack.lock().map_err(|e| e.to_string())?;
            *guard = Some((pack_id.to_string(), Arc::clone(&models_arc), vad_bytes.clone()));
        }

        Ok((models_arc, vad_bytes))
    }
}

pub fn format_words(words: &[Word]) -> String {
    let mut out = String::new();
    for w in words {
        if !out.is_empty() && !w.join {
            out.push(' ');
        }
        out.push_str(&w.text);
    }
    out
}

pub fn detect_language(
    vad_bytes: &[u8],
    samples: &[f32],
    available_langs: &[&str],
) -> Option<String> {
    let lid_path = models::models_dir().join("tinylid.bin");
    let lid_bytes = fs::read(&lid_path).ok()?;
    let mut lid = tinyasr::lid::Model::from_bytes(&lid_bytes).ok()?;
    lid.set_vad(vad_bytes).ok()?;
    lid.detect(samples, available_langs).map(|(lang, _prob)| lang)
}

pub fn preload_if_installed(app: &AppHandle) {
    let app_clone = app.clone();
    std::thread::spawn(move || {
        let engine = app_clone.state::<AsrEngine>();
        let pack_id = engine
            .active_pack
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| "en-fa".to_string());
        let _ = engine.ensure_loaded(&app_clone, &pack_id);
    });
}

fn join_parts(parts: &[&str]) -> String {
    parts
        .iter()
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

/// Real-time streaming transcription loop while `is_recording` is true.
pub fn spawn_streaming_worker(
    app: AppHandle,
    is_recording: Arc<AtomicBool>,
    stream_queue: Arc<Mutex<Vec<f32>>>,
) {
    std::thread::spawn(move || {
        let engine = app.state::<AsrEngine>();
        let pack_id = engine
            .active_pack
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| "en-fa".to_string());
        let pref_lang = engine
            .selected_lang
            .lock()
            .map(|g| g.clone())
            .unwrap_or_else(|_| "auto".to_string());

        let (models, vad_bytes) = match engine.ensure_loaded(&app, &pack_id) {
            Ok(res) => res,
            Err(err) => {
                let _ = app.emit("audio-error", err);
                return;
            }
        };

        let model_langs = models.langs();
        let lang_refs: &[&str] = &model_langs;

        // If AUTO is chosen and model has multiple languages, wait for actual speech energy (~0.6s after voice starts) for TinyLID
        let mut initial_audio = Vec::new();
        let mut speech_samples: usize = 0;
        let resolved_lang = if pref_lang.eq_ignore_ascii_case("auto") && lang_refs.len() > 1 {
            while is_recording.load(Ordering::SeqCst)
                && speech_samples < 9600
                && initial_audio.len() < 48000
            {
                let drained: Vec<f32> = if let Ok(mut q) = stream_queue.lock() {
                    q.drain(..).collect()
                } else {
                    Vec::new()
                };
                if !drained.is_empty() {
                    let rms = (drained.iter().map(|s| s * s).sum::<f32>()
                        / drained.len() as f32)
                        .sqrt();
                    if rms > 0.012 || speech_samples > 0 {
                        speech_samples += drained.len();
                    }
                    initial_audio.extend_from_slice(&drained);
                }
                std::thread::sleep(Duration::from_millis(50));
            }
            if initial_audio.is_empty() {
                return;
            }
            detect_language(&vad_bytes, &initial_audio, lang_refs)
                .unwrap_or_else(|| lang_refs.first().copied().unwrap_or("en").to_string())
        } else if lang_refs.iter().any(|l| l.eq_ignore_ascii_case(&pref_lang)) {
            pref_lang.to_lowercase()
        } else {
            lang_refs.first().copied().unwrap_or("en").to_string()
        };

        let lang_upper = resolved_lang.to_uppercase();
        let _ = app.emit(
            "caption-update",
            CaptionUpdate {
                text: String::new(),
                is_final: false,
                lang: lang_upper.clone(),
            },
        );
        let mut session = match Session::new(&models, &resolved_lang, Default::default()) {
            Ok(s) => s,
            Err(err) => {
                let _ = app.emit("audio-error", format!("Session error: {err}"));
                return;
            }
        };

        let mut committed = String::new();
        let mut last_typed_len: usize = 0;
        let mut process_events = |events: Vec<Event>| {
            for event in events {
                match event {
                    Event::Partial { open, tail } => {
                        let open_str = format_words(&open);
                        let tail_str = format_words(&tail);
                        let preview = join_parts(&[&committed, &open_str, &tail_str]);
                        let _ = app.emit(
                            "caption-update",
                            CaptionUpdate {
                                text: preview,
                                is_final: false,
                                lang: lang_upper.clone(),
                            },
                        );
                    }
                    Event::Commit(words) => {
                        let chunk = format_words(&words);
                        if !chunk.is_empty() {
                            let normalized = chunk
                                .trim()
                                .trim_matches(|c: char| matches!(c, '.' | '،' | ',' | '!' | '?' | '؟'))
                                .to_lowercase();

                            let cmd_enabled = engine.voice_commands.load(Ordering::SeqCst);
                            if cmd_enabled
                                && matches!(
                                    normalized.as_str(),
                                    "خط جدید" | "برو خط بعد" | "new line" | "newline" | "enter"
                                )
                            {
                                committed.push('\n');
                                let _ = app.emit(
                                    "caption-update",
                                    CaptionUpdate {
                                        text: committed.clone(),
                                        is_final: false,
                                        lang: lang_upper.clone(),
                                    },
                                );
                                if engine.auto_type.load(Ordering::SeqCst) {
                                    let _ = typer::press_enter();
                                    last_typed_len = 1;
                                }
                                continue;
                            }

                            if cmd_enabled
                                && matches!(
                                    normalized.as_str(),
                                    "پاک کن" | "undo" | "scratch that"
                                )
                            {
                                if engine.auto_type.load(Ordering::SeqCst) && last_typed_len > 0 {
                                    let _ = typer::backspace_chars(last_typed_len);
                                    last_typed_len = 0;
                                }
                                continue;
                            }

                            if !committed.is_empty() && !committed.ends_with('\n') {
                                committed.push(' ');
                            }
                            committed.push_str(&chunk);
                            let _ = app.emit(
                                "caption-update",
                                CaptionUpdate {
                                    text: committed.clone(),
                                    is_final: false,
                                    lang: lang_upper.clone(),
                                },
                            );
                            if engine.auto_type.load(Ordering::SeqCst) {
                                let typed = format!("{chunk} ");
                                last_typed_len = typed.chars().count();
                                let _ = typer::type_unicode_text(&typed);
                            }
                        }
                    }
                    Event::Replace(words) => {
                        committed = format_words(&words);
                    }
                    _ => {}
                }
            }
        };

        if !initial_audio.is_empty() {
            let events = session.push(&initial_audio);
            process_events(events);
        }

        // Stream live chunks every ~120ms while recording
        while is_recording.load(Ordering::SeqCst) {
            let chunk: Vec<f32> = if let Ok(mut q) = stream_queue.lock() {
                q.drain(..).collect()
            } else {
                Vec::new()
            };

            if !chunk.is_empty() {
                let events = session.push(&chunk);
                process_events(events);
            } else {
                std::thread::sleep(Duration::from_millis(50));
            }
        }

        // Drain any remaining audio after stop + finish session
        let tail_chunk: Vec<f32> = if let Ok(mut q) = stream_queue.lock() {
            q.drain(..).collect()
        } else {
            Vec::new()
        };
        if !tail_chunk.is_empty() {
            let events = session.push(&tail_chunk);
            process_events(events);
        }
        let finish_events = session.finish();
        process_events(finish_events);

        let final_text = committed.trim().to_string();
        if !final_text.is_empty() {
            let _ = app.emit(
                "caption-update",
                CaptionUpdate {
                    text: final_text.clone(),
                    is_final: true,
                    lang: lang_upper,
                },
            );
            if let Ok(mut hist) = engine.history.lock() {
                hist.insert(0, final_text);
                if hist.len() > 30 {
                    hist.truncate(30);
                }
            }
        }
    });
}
