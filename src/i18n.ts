export type Lang = "tr" | "en";

const TR = {
  appName: "Atölye",
  appDesc: "%100 yerel ve açık kaynaklı PDF, görsel, ses, video, metin, veri ve güvenlik araç kutusu",
  navConvert: "Dönüştür",
  navPdf: "PDF",
  navImages: "Görsel",
  navDraw: "Çizim",
  navAudio: "Ses",
  navVideo: "Video",
  navText: "Metin",
  navData: "Veri",
  navSecurity: "Güvenlik",
  navOther: "Diğer",
  searchTools: "Araç Ara (⌘K)",
  aiSettingsTab: "Yerel Modeller",
  whisperModel: "Whisper Ses Modeli",
  voiceLang: "Sesli Dikte Dili",
  privacyNote: "%100 Yerel — Hiçbir dosya veya metin cihazınızdan dışarı çıkmaz.",
};

const EN: typeof TR = {
  appName: "Atölye",
  appDesc: "100% local open-source PDF, image, audio, video, text, data and security toolkit",
  navConvert: "Convert",
  navPdf: "PDF",
  navImages: "Images",
  navDraw: "Draw",
  navAudio: "Audio",
  navVideo: "Video",
  navText: "Text",
  navData: "Data",
  navSecurity: "Security",
  navOther: "Other",
  searchTools: "Search Tools (⌘K)",
  aiSettingsTab: "Local Models",
  whisperModel: "Whisper Voice Model",
  voiceLang: "Voice Dictation Language",
  privacyNote: "100% Local — No files or text ever leave your device.",
};

export function t(lang: Lang, key: keyof typeof TR): string {
  return (lang === "en" ? EN : TR)[key] ?? TR[key];
}
