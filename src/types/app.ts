import type { WhisperModelId } from "../services/whisper";

export interface AppConfig {
  language: "tr" | "en";
  theme: string;
  startAtLogin: boolean;
  autoCheckUpdates: boolean;
  lastUpdateCheck: number;
  whisperModel: WhisperModelId;
  voiceLang: string;
}

export const DEFAULT_CONFIG: AppConfig = {
  language: "tr",
  theme: "karanlik",
  startAtLogin: false,
  autoCheckUpdates: true,
  lastUpdateCheck: 0,
  whisperModel: "onnx-community/whisper-tiny",
  voiceLang: "tr-TR",
};
