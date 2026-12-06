pub mod state;

use state::{load_config, save_config, AppConfig};
use std::sync::Mutex;
use tauri::{Emitter, Manager, State};

struct AppState(Mutex<AppConfig>);

pub fn attach_console() {
    #[cfg(target_os = "windows")]
    unsafe {
        use windows::Win32::System::Console::{AttachConsole, ATTACH_PARENT_PROCESS};
        let _ = AttachConsole(ATTACH_PARENT_PROCESS);
    }
}

pub fn run_cli(args: &[String]) -> Option<i32> {
    match args.first().map(|s| s.as_str()) {
        Some("--help") | Some("-h") => {
            println!("tarus Atölye — Yapay zekâ asistanı ve yerel çok amaçlı araç kutusu");
            println!("Kullanım: atolye [--self-test | --help]");
            Some(0)
        }
        Some("--self-test") => {
            let cfg = load_config();
            println!(
                "{{\"ok\":true,\"version\":\"{}\",\"whisper\":\"{}\"}}",
                env!("CARGO_PKG_VERSION"),
                cfg.whisper_model
            );
            Some(0)
        }
        _ => None,
    }
}

#[tauri::command]
fn get_config(st: State<'_, AppState>) -> AppConfig {
    st.0.lock().map(|g| g.clone()).unwrap_or_default()
}

#[tauri::command]
fn update_config(
    app: tauri::AppHandle,
    st: State<'_, AppState>,
    cfg: AppConfig,
) -> Result<AppConfig, String> {
    save_config(&cfg)?;
    if let Ok(mut guard) = st.0.lock() {
        *guard = cfg.clone();
    }
    let _ = app.emit("config-changed", &cfg);
    Ok(cfg)
}

#[tauri::command]
fn check_ffmpeg() -> bool {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        return std::process::Command::new("ffmpeg")
            .arg("-version")
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false);
    }
    #[cfg(any(target_os = "android", target_os = "ios"))]
    false
}

#[tauri::command]
fn convert_with_ffmpeg(input_path: String, output_ext: String) -> Result<String, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    {
        let _ = (input_path, output_ext);
        return Err("Mobil platformda FFmpeg CLI desteklenmiyor.".to_string());
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let src = std::path::Path::new(&input_path);
        let stem = src.file_stem().and_then(|s| s.to_str()).unwrap_or("cikti");
        let parent = src.parent().unwrap_or_else(|| std::path::Path::new("."));
        let clean_ext = output_ext.trim_start_matches('.');
        let out_path = parent.join(format!("{stem}-atolye.{clean_ext}"));
        let out = std::process::Command::new("ffmpeg")
            .args(["-y", "-i", &input_path])
            .arg(&out_path)
            .output()
            .map_err(|e| format!("FFmpeg çalıştırılamadı: {e}"))?;
        if !out.status.success() {
            return Err(String::from_utf8_lossy(&out.stderr).to_string());
        }
        Ok(out_path.to_string_lossy().to_string())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial = load_config();
    let mut builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder
            .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }))
            .plugin(tauri_plugin_updater::Builder::new().build())
            .plugin(tauri_plugin_process::init());
    }

    builder
        .manage(AppState(Mutex::new(initial)))
        .invoke_handler(tauri::generate_handler![get_config, update_config, check_ffmpeg, convert_with_ffmpeg])
        .run(tauri::generate_context!())
        .expect("Atölye çalıştırılamadı");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_config_is_valid() {
        let cfg = AppConfig::default();
        assert_eq!(cfg.language, "tr");
        assert_eq!(cfg.whisper_model, "onnx-community/whisper-tiny");
        assert!(cfg.auto_check_updates);
    }

    #[test]
    fn cli_self_test_returns_zero() {
        let code = run_cli(&["--self-test".to_string()]);
        assert_eq!(code, Some(0));
    }
}
