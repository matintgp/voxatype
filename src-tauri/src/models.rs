use flate2::read::GzDecoder;
use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter};

const HF_BASE_URL: &str = "https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models";

#[derive(Clone, Serialize)]
pub struct ModelPackInfo {
    pub id: String,
    pub label: String,
    pub langs: Vec<String>,
    pub size_mb: u32,
    pub installed: bool,
}

#[derive(Clone, Serialize)]
pub struct DownloadProgress {
    pub pack_id: String,
    pub percent: u8,
    pub status: String,
}

pub fn models_dir() -> PathBuf {
    let base = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = base.join("VoxaType").join("models");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn available_packs() -> Vec<(&'static str, &'static str, &'static [&'static str], u32)> {
    vec![
        ("en-fa", "English + Persian (EN/FA)", &["en", "fa"], 35),
        ("fa", "Persian (Farsi)", &["fa"], 34),
        ("en-es-it-pt", "English / Spanish / Italian / Portuguese", &["en", "es", "it", "pt"], 36),
        ("ar", "Arabic", &["ar"], 35),
        ("fr-de", "French + German", &["fr", "de"], 36),
        ("en-ru-uk", "English / Russian / Ukrainian", &["en", "ru", "uk"], 35),
        ("ja", "Japanese", &["ja"], 35),
        ("ko", "Korean", &["ko"], 35),
    ]
}

pub fn list_packs() -> Vec<ModelPackInfo> {
    let dir = models_dir();
    available_packs()
        .into_iter()
        .map(|(id, label, langs, size_mb)| {
            let path = dir.join(format!("{id}.tzf"));
            ModelPackInfo {
                id: id.to_string(),
                label: label.to_string(),
                langs: langs.iter().map(|s| s.to_string()).collect(),
                size_mb,
                installed: path.exists(),
            }
        })
        .collect()
}

pub fn ensure_core_assets(app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
    let dir = models_dir();
    let vad_path = dir.join("silero_vad.onnx");
    let lid_path = dir.join("tinylid.bin");

    if !vad_path.exists() {
        download_and_gunzip(app, "silero_vad", "silero_vad.onnx.gz", &vad_path)?;
    }
    if !lid_path.exists() {
        download_and_gunzip(app, "tinylid", "tinylid.bin.gz", &lid_path)?;
    }
    Ok((vad_path, lid_path))
}

pub fn download_pack(app: &AppHandle, pack_id: &str) -> Result<PathBuf, String> {
    ensure_core_assets(app)?;
    let dir = models_dir();
    let dest = dir.join(format!("{pack_id}.tzf"));
    if dest.exists() {
        return Ok(dest);
    }
    let remote_name = format!("{pack_id}.tzf.gz");
    download_and_gunzip(app, pack_id, &remote_name, &dest)?;
    Ok(dest)
}

pub fn delete_pack(pack_id: &str) -> Result<(), String> {
    let path = models_dir().join(format!("{pack_id}.tzf"));
    if path.exists() {
        fs::remove_file(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn download_and_gunzip(
    app: &AppHandle,
    pack_id: &str,
    remote_gz_name: &str,
    dest_path: &PathBuf,
) -> Result<(), String> {
    let url = format!("{HF_BASE_URL}/{remote_gz_name}");
    let _ = app.emit(
        "download-progress",
        DownloadProgress {
            pack_id: pack_id.to_string(),
            percent: 0,
            status: format!("CONNECTING: {remote_gz_name}"),
        },
    );

    let resp = ureq::get(&url)
        .call()
        .map_err(|e| format!("Download failed for {remote_gz_name}: {e}"))?;

    let total_bytes: u64 = resp
        .header("Content-Length")
        .and_then(|v| v.parse().ok())
        .unwrap_or(0);

    let mut reader = resp.into_reader();
    let mut gz_bytes = Vec::new();
    let mut buf = [0u8; 32 * 1024];
    let mut downloaded: u64 = 0;
    let mut last_percent: u8 = 0;

    loop {
        let n = reader.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        gz_bytes.extend_from_slice(&buf[..n]);
        downloaded += n as u64;

        if total_bytes > 0 {
            let pct = ((downloaded * 90) / total_bytes).min(90) as u8;
            if pct >= last_percent + 3 {
                last_percent = pct;
                let _ = app.emit(
                    "download-progress",
                    DownloadProgress {
                        pack_id: pack_id.to_string(),
                        percent: pct,
                        status: format!("DOWNLOADING {pct}%"),
                    },
                );
            }
        }
    }

    let _ = app.emit(
        "download-progress",
        DownloadProgress {
            pack_id: pack_id.to_string(),
            percent: 95,
            status: "DECOMPRESSING...".to_string(),
        },
    );

    let mut decoder = GzDecoder::new(&gz_bytes[..]);
    let tmp_path = dest_path.with_extension("tmp");
    {
        let mut out = File::create(&tmp_path).map_err(|e| e.to_string())?;
        let mut decomp_buf = [0u8; 64 * 1024];
        loop {
            let n = decoder.read(&mut decomp_buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            out.write_all(&decomp_buf[..n]).map_err(|e| e.to_string())?;
        }
    }

    fs::rename(&tmp_path, dest_path).map_err(|e| e.to_string())?;

    let _ = app.emit(
        "download-progress",
        DownloadProgress {
            pack_id: pack_id.to_string(),
            percent: 100,
            status: "READY".to_string(),
        },
    );

    Ok(())
}
