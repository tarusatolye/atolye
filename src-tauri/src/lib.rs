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
                "{{\"ok\":true,\"version\":\"{}\",\"provider\":\"{}\"}}",
                env!("CARGO_PKG_VERSION"),
                cfg.ai_provider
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

pub fn run() {
    let initial = load_config();
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(AppState(Mutex::new(initial)))
        .invoke_handler(tauri::generate_handler![get_config, update_config])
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
        assert_eq!(cfg.ai_provider, "ollama");
        assert!(cfg.auto_check_updates);
    }

    #[test]
    fn cli_self_test_returns_zero() {
        let code = run_cli(&["--self-test".to_string()]);
        assert_eq!(code, Some(0));
    }
}
