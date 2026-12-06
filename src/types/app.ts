export type AiProvider = "ollama" | "openai" | "gemini" | "anthropic";

export interface AppConfig {
  language: "tr" | "en";
  theme: string;
  startAtLogin: boolean;
  autoCheckUpdates: boolean;
  lastUpdateCheck: number;
  aiProvider: AiProvider;
  aiModel: string;
  ollamaUrl: string;
  openaiKey: string;
  geminiKey: string;
  anthropicKey: string;
  voiceLang: string;
}

export const DEFAULT_CONFIG: AppConfig = {
  language: "tr",
  theme: "karanlik",
  startAtLogin: false,
  autoCheckUpdates: true,
  lastUpdateCheck: 0,
  aiProvider: "ollama",
  aiModel: "llama3.2",
  ollamaUrl: "http://localhost:11434",
  openaiKey: "",
  geminiKey: "",
  anthropicKey: "",
  voiceLang: "tr-TR",
};
