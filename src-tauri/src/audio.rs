use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

const TARGET_SAMPLE_RATE: u32 = 16000;
const BAR_COUNT: usize = 22;

pub struct AudioManager {
    pub is_recording: Arc<AtomicBool>,
    pub samples_16k: Arc<Mutex<Vec<f32>>>,
    pub stream_queue: Arc<Mutex<Vec<f32>>>,
    pub selected_device: Mutex<Option<String>>,
    stop_tx: Mutex<Option<std::sync::mpsc::Sender<()>>>,
}

impl AudioManager {
    pub fn new() -> Self {
        Self {
            is_recording: Arc::new(AtomicBool::new(false)),
            samples_16k: Arc::new(Mutex::new(Vec::new())),
            stream_queue: Arc::new(Mutex::new(Vec::new())),
            selected_device: Mutex::new(None),
            stop_tx: Mutex::new(None),
        }
    }
}

pub fn list_input_devices() -> Vec<String> {
    let host = cpal::default_host();
    let Ok(devices) = host.input_devices() else {
        return Vec::new();
    };
    devices
        .filter_map(|d| d.name().ok())
        .collect()
}

fn downsample_to_16k(input: &[f32], input_rate: u32, channels: usize) -> Vec<f32> {
    if input.is_empty() || channels == 0 {
        return Vec::new();
    }
    let mono_len = input.len() / channels;
    let mut mono = Vec::with_capacity(mono_len);
    for frame in input.chunks_exact(channels) {
        let sum: f32 = frame.iter().sum();
        mono.push(sum / channels as f32);
    }

    if input_rate == TARGET_SAMPLE_RATE {
        return mono;
    }

    let ratio = input_rate as f64 / TARGET_SAMPLE_RATE as f64;
    let out_len = (mono.len() as f64 / ratio) as usize;
    let mut out = Vec::with_capacity(out_len);
    for i in 0..out_len {
        let src_idx = (i as f64 * ratio) as usize;
        if src_idx < mono.len() {
            out.push(mono[src_idx]);
        }
    }
    out
}

fn compute_bars(samples: &[f32]) -> Vec<f32> {
    if samples.is_empty() {
        return vec![0.12; BAR_COUNT];
    }
    let chunk_size = (samples.len() / BAR_COUNT).max(1);
    let mut bars = Vec::with_capacity(BAR_COUNT);
    for i in 0..BAR_COUNT {
        let start = i * chunk_size;
        let end = ((i + 1) * chunk_size).min(samples.len());
        if start >= samples.len() {
            bars.push(0.12);
            continue;
        }
        let slice = &samples[start..end];
        let rms = (slice.iter().map(|s| s * s).sum::<f32>() / slice.len() as f32).sqrt();
        // Boost mic RMS for crisp visual response
        let level = (rms * 8.5).clamp(0.12, 1.0);
        bars.push(level);
    }
    bars
}

pub fn start_capture(app: &AppHandle, state: &AudioManager) -> Result<(), String> {
    if state.is_recording.load(Ordering::SeqCst) {
        return Ok(());
    }

    {
        let mut buf = state.samples_16k.lock().map_err(|e| e.to_string())?;
        buf.clear();
    }
    {
        let mut q = state.stream_queue.lock().map_err(|e| e.to_string())?;
        q.clear();
    }

    let (tx, rx) = std::sync::mpsc::channel::<()>();
    {
        let mut guard = state.stop_tx.lock().map_err(|e| e.to_string())?;
        *guard = Some(tx);
    }

    state.is_recording.store(true, Ordering::SeqCst);
    let _ = app.emit("recording-state", true);

    let is_recording = Arc::clone(&state.is_recording);
    let samples_16k = Arc::clone(&state.samples_16k);
    let stream_queue = Arc::clone(&state.stream_queue);
    let preferred_device = state
        .selected_device
        .lock()
        .ok()
        .and_then(|g| g.clone());
    let app_handle = app.clone();

    std::thread::spawn(move || {
        let host = cpal::default_host();
        let chosen = preferred_device.and_then(|target| {
            host.input_devices()
                .ok()?
                .find(|d| d.name().ok().as_deref() == Some(target.as_str()))
        });
        let Some(device) = chosen.or_else(|| host.default_input_device()) else {
            let _ = app_handle.emit("audio-error", "No microphone input device found");
            is_recording.store(false, Ordering::SeqCst);
            let _ = app_handle.emit("recording-state", false);
            return;
        };

        let Ok(config) = device.default_input_config() else {
            let _ = app_handle.emit("audio-error", "Failed to read microphone config");
            is_recording.store(false, Ordering::SeqCst);
            let _ = app_handle.emit("recording-state", false);
            return;
        };

        let sample_rate = config.sample_rate().0;
        let channels = config.channels() as usize;
        let live_window: Arc<Mutex<Vec<f32>>> = Arc::new(Mutex::new(Vec::new()));
        let live_window_cb = Arc::clone(&live_window);
        let samples_cb = Arc::clone(&samples_16k);
        let queue_cb = Arc::clone(&stream_queue);

        let err_fn = |err| eprintln!("Audio stream error: {err}");

        let stream_res = match config.sample_format() {
            cpal::SampleFormat::F32 => device.build_input_stream(
                &config.into(),
                move |data: &[f32], _| {
                    let down = downsample_to_16k(data, sample_rate, channels);
                    if let Ok(mut buf) = samples_cb.lock() {
                        buf.extend_from_slice(&down);
                    }
                    if let Ok(mut q) = queue_cb.lock() {
                        q.extend_from_slice(&down);
                    }
                    if let Ok(mut win) = live_window_cb.lock() {
                        win.extend_from_slice(&down);
                        if win.len() > 2048 {
                            let excess = win.len() - 2048;
                            win.drain(0..excess);
                        }
                    }
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::I16 => device.build_input_stream(
                &config.into(),
                move |data: &[i16], _| {
                    let f32_data: Vec<f32> = data.iter().map(|&s| s as f32 / i16::MAX as f32).collect();
                    let down = downsample_to_16k(&f32_data, sample_rate, channels);
                    if let Ok(mut buf) = samples_cb.lock() {
                        buf.extend_from_slice(&down);
                    }
                    if let Ok(mut q) = queue_cb.lock() {
                        q.extend_from_slice(&down);
                    }
                    if let Ok(mut win) = live_window_cb.lock() {
                        win.extend_from_slice(&down);
                        if win.len() > 2048 {
                            let excess = win.len() - 2048;
                            win.drain(0..excess);
                        }
                    }
                },
                err_fn,
                None,
            ),
            cpal::SampleFormat::U16 => device.build_input_stream(
                &config.into(),
                move |data: &[u16], _| {
                    let f32_data: Vec<f32> = data
                        .iter()
                        .map(|&s| (s as f32 - 32768.0) / 32768.0)
                        .collect();
                    let down = downsample_to_16k(&f32_data, sample_rate, channels);
                    if let Ok(mut buf) = samples_cb.lock() {
                        buf.extend_from_slice(&down);
                    }
                    if let Ok(mut q) = queue_cb.lock() {
                        q.extend_from_slice(&down);
                    }
                    if let Ok(mut win) = live_window_cb.lock() {
                        win.extend_from_slice(&down);
                        if win.len() > 2048 {
                            let excess = win.len() - 2048;
                            win.drain(0..excess);
                        }
                    }
                },
                err_fn,
                None,
            ),
            _ => {
                let _ = app_handle.emit("audio-error", "Unsupported audio sample format");
                is_recording.store(false, Ordering::SeqCst);
                let _ = app_handle.emit("recording-state", false);
                return;
            }
        };

        let Ok(stream) = stream_res else {
            let _ = app_handle.emit("audio-error", "Failed to open microphone stream");
            is_recording.store(false, Ordering::SeqCst);
            let _ = app_handle.emit("recording-state", false);
            return;
        };

        if stream.play().is_err() {
            is_recording.store(false, Ordering::SeqCst);
            let _ = app_handle.emit("recording-state", false);
            return;
        }

        let mut last_emit = Instant::now();
        loop {
            if rx.try_recv().is_ok() || !is_recording.load(Ordering::SeqCst) {
                break;
            }
            if last_emit.elapsed() >= Duration::from_millis(60) {
                let bars = if let Ok(win) = live_window.lock() {
                    compute_bars(&win)
                } else {
                    vec![0.12; BAR_COUNT]
                };
                let _ = app_handle.emit("audio-levels", bars);
                last_emit = Instant::now();
            }
            std::thread::sleep(Duration::from_millis(16));
        }

        drop(stream);
        let _ = app_handle.emit("audio-levels", vec![0.12; BAR_COUNT]);
    });

    Ok(())
}

pub fn stop_capture(app: &AppHandle, state: &AudioManager) -> Result<usize, String> {
    if !state.is_recording.load(Ordering::SeqCst) {
        return Ok(0);
    }

    state.is_recording.store(false, Ordering::SeqCst);
    if let Ok(mut guard) = state.stop_tx.lock() {
        if let Some(tx) = guard.take() {
            let _ = tx.send(());
        }
    }

    let _ = app.emit("recording-state", false);
    let len = state.samples_16k.lock().map(|b| b.len()).unwrap_or(0);
    Ok(len)
}
