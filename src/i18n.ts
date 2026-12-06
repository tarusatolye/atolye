export type Lang = "tr" | "en";

const TR = {
  appName: "Atölye",
  appDesc: "Yapay zekâ asistanı ve %100 yerel görsel, PDF, geliştirici, metin ve güvenlik araç kutusu",
  navAssistant: "Asistan",
  navImages: "Görsel",
  navPdf: "PDF",
  navDev: "Geliştirici",
  navText: "Metin & Çeviri",
  aiSettingsTab: "Yapay Zekâ",
  aiProvider: "Sağlayıcı",
  aiModel: "Model Adı",
  ollamaUrl: "Ollama Adresi",
  apiKey: "API Anahtarı",
  voiceLang: "Sesli Dikte Dili",
  privacyNote: "Tüm dosya, görsel, PDF ve geliştirici işlemleri cihazınızda yerel çalışır; sunucuya yüklenmez.",
};

const EN: typeof TR = {
  appName: "Atölye",
  appDesc: "AI assistant and 100% local image, PDF, developer, text and security toolkit",
  navAssistant: "Assistant",
  navImages: "Images",
  navPdf: "PDF",
  navDev: "Developer",
  navText: "Text & Translate",
  aiSettingsTab: "AI Assistant",
  aiProvider: "Provider",
  aiModel: "Model Name",
  ollamaUrl: "Ollama URL",
  apiKey: "API Key",
  voiceLang: "Voice Dictation Language",
  privacyNote: "All file, image, PDF and developer tools run locally on your device; nothing is uploaded.",
};

export function t(lang: Lang, key: keyof typeof TR): string {
  return (lang === "en" ? EN : TR)[key] ?? TR[key];
}
