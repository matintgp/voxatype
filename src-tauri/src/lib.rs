mod asr;
mod audio;
mod models;
mod typer;

use asr::AsrEngine;
use audio::AudioManager;
use models::ModelPackInfo;
use std::sync::{atomic::Ordering, Arc, Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    AppHandle, Emitter, Manager, State,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

struct HotkeyConfig {
    mode: Mutex<String>, // "toggle" | "ptt"
    shortcut: Mutex<Shortcut>,
}

fn parse_shortcut(id: &str) -> Shortcut {
    match id {
        "ctrl+shift+space" => Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space),
        "ctrl+alt+v" => Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyV),
        "f9" => Shortcut::new(None, Code::F9),
        _ => Shortcut::new(Some(Modifiers::ALT), Code::Space),
    }
}

fn start_with_streaming(app: &AppHandle) -> Result<(), String> {
    let audio = app.state::<AudioManager>();
    if audio.is_recording.load(Ordering::SeqCst) {
        return Ok(());
    }
    audio::start_capture(app, &audio)?;
    asr::spawn_streaming_worker(
        app.clone(),
        Arc::clone(&audio.is_recording),
        Arc::clone(&audio.stream_queue),
    );
    Ok(())
}

#[tauri::command]
fn toggle_recording(app: AppHandle, audio: State<'_, AudioManager>) -> Result<bool, String> {
    if audio.is_recording.load(Ordering::SeqCst) {
        let _ = audio::stop_capture(&app, &audio);
        Ok(false)
    } else {
        start_with_streaming(&app)?;
        Ok(true)
    }
}

#[tauri::command]
fn list_model_packs() -> Vec<ModelPackInfo> {
    models::list_packs()
}

#[tauri::command]
async fn download_model_pack(app: AppHandle, pack_id: String) -> Result<Vec<ModelPackInfo>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        models::download_pack(&app, &pack_id)?;
        Ok(models::list_packs())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn delete_model_pack(pack_id: String) -> Result<Vec<ModelPackInfo>, String> {
    models::delete_pack(&pack_id)?;
    Ok(models::list_packs())
}

#[tauri::command]
fn set_active_pack(app: AppHandle, engine: State<'_, AsrEngine>, pack_id: String) -> Result<(), String> {
    {
        let mut guard = engine.active_pack.lock().map_err(|e| e.to_string())?;
        *guard = pack_id;
    }
    asr::preload_if_installed(&app);
    Ok(())
}

#[tauri::command]
fn set_lang_pref(engine: State<'_, AsrEngine>, lang: String) -> Result<(), String> {
    let mut guard = engine.selected_lang.lock().map_err(|e| e.to_string())?;
    *guard = lang;
    Ok(())
}

#[tauri::command]
fn set_auto_type(engine: State<'_, AsrEngine>, enabled: bool) {
    engine.auto_type.store(enabled, Ordering::SeqCst);
}

#[tauri::command]
fn set_voice_commands(engine: State<'_, AsrEngine>, enabled: bool) {
    engine.voice_commands.store(enabled, Ordering::SeqCst);
}

#[tauri::command]
fn list_input_devices() -> Vec<String> {
    audio::list_input_devices()
}

#[tauri::command]
fn set_input_device(audio: State<'_, AudioManager>, device: Option<String>) -> Result<(), String> {
    let mut guard = audio.selected_device.lock().map_err(|e| e.to_string())?;
    *guard = device;
    Ok(())
}

#[tauri::command]
fn set_hotkey_config(
    app: AppHandle,
    cfg: State<'_, HotkeyConfig>,
    shortcut_id: String,
    mode: String,
) -> Result<(), String> {
    let new_sc = parse_shortcut(&shortcut_id);
    app.global_shortcut()
        .unregister_all()
        .map_err(|e| e.to_string())?;
    app.global_shortcut()
        .register(new_sc)
        .map_err(|e| e.to_string())?;

    if let Ok(mut g) = cfg.shortcut.lock() {
        *g = new_sc;
    }
    if let Ok(mut m) = cfg.mode.lock() {
        *m = mode;
    }
    Ok(())
}

#[tauri::command]
fn get_autostart_enabled(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn set_autostart_enabled(app: AppHandle, enabled: bool) -> Result<(), String> {
    let mgr = app.autolaunch();
    if enabled {
        mgr.enable().map_err(|e| e.to_string())
    } else {
        mgr.disable().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn get_history(engine: State<'_, AsrEngine>) -> Vec<String> {
    engine.history.lock().map(|h| h.clone()).unwrap_or_default()
}

#[tauri::command]
fn open_settings_window(app: AppHandle) {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.hide();
    }
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.set_focus();
    }
}

#[tauri::command]
fn hide_settings_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.show();
    }
}

#[tauri::command]
fn set_pet_style(app: AppHandle, pet_id: String) {
    let _ = app.emit("pet-changed", pet_id);
}

#[tauri::command]
fn set_theme_mode(app: AppHandle, theme: String) {
    let _ = app.emit("theme-changed", theme);
}

#[tauri::command]
fn set_caption_behavior(app: AppHandle, auto_hide: bool, auto_collapse: bool) {
    let _ = app.emit("caption-behavior-changed", (auto_hide, auto_collapse));
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let default_hotkey = Shortcut::new(Some(Modifiers::ALT), Code::Space);

    tauri::Builder::default()
        .manage(AudioManager::new())
        .manage(AsrEngine::new())
        .manage(HotkeyConfig {
            mode: Mutex::new("toggle".to_string()),
            shortcut: Mutex::new(default_hotkey),
        })
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![]),
        ))
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    let cfg = app.state::<HotkeyConfig>();
                    let active_sc = cfg
                        .shortcut
                        .lock()
                        .map(|s| *s)
                        .unwrap_or(default_hotkey);
                    if shortcut != &active_sc {
                        return;
                    }

                    let mode = cfg
                        .mode
                        .lock()
                        .map(|m| m.clone())
                        .unwrap_or_else(|_| "toggle".to_string());
                    let audio = app.state::<AudioManager>();

                    if mode == "ptt" {
                        match event.state() {
                            ShortcutState::Pressed => {
                                if let Some(window) = app.get_webview_window("main") {
                                    let _ = window.show();
                                }
                                if !audio.is_recording.load(Ordering::SeqCst) {
                                    let _ = start_with_streaming(app);
                                }
                            }
                            ShortcutState::Released => {
                                if audio.is_recording.load(Ordering::SeqCst) {
                                    let _ = audio::stop_capture(app, &audio);
                                }
                            }
                        }
                    } else if event.state() == ShortcutState::Pressed {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                        }
                        if audio.is_recording.load(Ordering::SeqCst) {
                            let _ = audio::stop_capture(app, &audio);
                        } else {
                            let _ = start_with_streaming(app);
                        }
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            toggle_recording,
            list_model_packs,
            download_model_pack,
            delete_model_pack,
            set_active_pack,
            set_lang_pref,
            set_auto_type,
            set_voice_commands,
            list_input_devices,
            set_input_device,
            set_hotkey_config,
            get_autostart_enabled,
            set_autostart_enabled,
            get_history,
            open_settings_window,
            hide_settings_window,
            set_pet_style,
            set_theme_mode,
            set_caption_behavior,
        ])
        .setup(move |app| {
            let toggle_item =
                MenuItem::with_id(app, "toggle", "Show / Hide VoxaType", true, None::<&str>)?;
            let settings_item =
                MenuItem::with_id(app, "settings", "Settings & Model Hub", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&toggle_item, &settings_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .tooltip("VoxaType // 01")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "toggle" => {
                        if let Some(window) = app.get_webview_window("main") {
                            if window.is_visible().unwrap_or(false) {
                                let _ = window.hide();
                            } else {
                                let _ = window.show();
                            }
                        }
                    }
                    "settings" => {
                        open_settings_window(app.clone());
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _tray = tray_builder.build(app)?;

            // Register default hotkey without crashing if another app already holds Alt+Space
            if app.global_shortcut().register(default_hotkey).is_err() {
                let fallback = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::Space);
                if app.global_shortcut().register(fallback).is_ok() {
                    let cfg = app.state::<HotkeyConfig>();
                    if let Ok(mut s) = cfg.shortcut.lock() {
                        *s = fallback;
                    };
                }
            }

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
            }

            asr::preload_if_installed(app.handle());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running VoxaType");
}
