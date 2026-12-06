use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AppConfig {
    pub language: String,
    pub theme: String,
    pub start_at_login: bool,
    pub auto_check_updates: bool,
    pub last_update_check: u64,
    pub whisper_model: String,
    pub voice_lang: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            language: "tr".to_string(),
            theme: "karanlik".to_string(),
            start_at_login: false,
            auto_check_updates: true,
            last_update_check: 0,
            whisper_model: "onnx-community/whisper-tiny".to_string(),
            voice_lang: "tr-TR".to_string(),
        }
    }
}

pub fn config_path() -> PathBuf {
    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        return PathBuf::from(home)
            .join("Library/Application Support/tr.tarus.atolye/ayarlar.json");
    }
    #[cfg(target_os = "windows")]
    if let Ok(appdata) = std::env::var("APPDATA") {
        return PathBuf::from(appdata).join("tr.tarus.atolye/ayarlar.json");
    }
    PathBuf::from(".atolye-ayarlar.json")
}

pub fn load_config() -> AppConfig {
    let p = config_path();
    if let Ok(raw) = fs::read_to_string(&p) {
        if let Ok(cfg) = serde_json::from_str::<AppConfig>(&raw) {
            return cfg;
        }
    }
    AppConfig::default()
}

pub fn save_config(cfg: &AppConfig) -> Result<(), String> {
    let p = config_path();
    if let Some(parent) = p.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(cfg).map_err(|e| e.to_string())?;
    fs::write(&p, json).map_err(|e| e.to_string())
}
