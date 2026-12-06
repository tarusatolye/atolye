import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { DEFAULT_CONFIG, type AppConfig } from "../types/app";

const STORAGE_KEY = "tarus-atolye-config";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function getConfig(): Promise<AppConfig> {
  if (!isTauriRuntime()) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return DEFAULT_CONFIG;
  }
  return invoke<AppConfig>("get_config");
}

export async function updateConfig(cfg: AppConfig): Promise<AppConfig> {
  if (!isTauriRuntime()) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      /* ignore */
    }
    return cfg;
  }
  return invoke<AppConfig>("update_config", { cfg });
}

export async function onConfigChanged(cb: (cfg: AppConfig) => void): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};
  return listen<AppConfig>("config-changed", (ev) => cb(ev.payload));
}
