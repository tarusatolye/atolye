import React, { useEffect, useState } from "react";
import { Code2, FileText, Image as ImageIcon, Languages, Sparkles } from "lucide-react";
import { getConfig, onConfigChanged, updateConfig } from "./api/tauri";
import { AsistanPanel } from "./components/AsistanPanel";
import { GelistiriciPanel } from "./components/GelistiriciPanel";
import { GorselPanel } from "./components/GorselPanel";
import { MetinPanel } from "./components/MetinPanel";
import { PdfPanel } from "./components/PdfPanel";
import {
  AyarBolumu,
  AyarlarSayfasi,
  AyarSatiri,
  GenelBolumu,
  GuncellemeKarti,
  HakkindaSayfasi,
  Secim,
  TemaBolumu,
  UygulamaKabugu,
  YanMenu,
  YAN_AYARLAR,
  YAN_HAKKINDA,
  type AyarTemaId,
} from "./components/ayarlar";
import { t } from "./i18n";
import { DEFAULT_CONFIG, type AiProvider, type AppConfig } from "./types/app";
import { checkForUpdate, downloadAndInstall, gunGectiMi, restart, sade, type UpdateState } from "./updater";

const SURUM = "0.1.0";
const REPO_URL = "https://github.com/tarusatolye/atolye";
const SOZLESME_URL = `${REPO_URL}/blob/main/KULLANIM-SOZLESMESI.md`;
const UCUNCU_TARAF = [
  { ad: "Tauri", lisans: "Apache-2.0 / MIT", url: "https://github.com/tauri-apps/tauri" },
  { ad: "React", lisans: "MIT", url: "https://github.com/facebook/react" },
  { ad: "pdf-lib", lisans: "MIT", url: "https://github.com/Hopding/pdf-lib" },
  { ad: "lucide-react", lisans: "ISC", url: "https://github.com/lucide-icons/lucide" },
  { ad: "Tailwind CSS", lisans: "MIT", url: "https://github.com/tailwindlabs/tailwindcss" },
];

const PROVIDERS = [
  { value: "ollama", label: "Ollama (Yerel / Ücretsiz)" },
  { value: "gemini", label: "Google Gemini" },
  { value: "openai", label: "OpenAI (ChatGPT)" },
  { value: "anthropic", label: "Anthropic (Claude)" },
];

const VOICE_LANGS = [
  { value: "tr-TR", label: "Türkçe (tr-TR)" },
  { value: "en-US", label: "English (en-US)" },
];

const NAV_ASISTAN = "asistan";
const NAV_GORSEL = "gorsel";
const NAV_PDF = "pdf";
const NAV_GELISTIRICI = "gelistirici";
const NAV_METIN = "metin";

export const App: React.FC = () => {
  const [cfg, setCfg] = useState<AppConfig>(DEFAULT_CONFIG);
  const [sayfa, setSayfa] = useState<string>(NAV_ASISTAN);
  const [durum, setDurum] = useState<UpdateState>({ kind: "idle" });

  useEffect(() => {
    void getConfig().then((c) => {
      setCfg(c);
      document.documentElement.setAttribute("data-theme", c.theme || "karanlik");
    });
    let un: (() => void) | undefined;
    void onConfigChanged((c) => {
      setCfg(c);
      document.documentElement.setAttribute("data-theme", c.theme || "karanlik");
    }).then((u) => (un = u));
    return () => un?.();
  }, []);

  useEffect(() => {
    if (!cfg.autoCheckUpdates || !gunGectiMi(cfg.lastUpdateCheck)) return;
    void checkForUpdate().then((u) => {
      if (u) setDurum({ kind: "available", version: u.version });
    }).catch(() => {});
  }, [cfg.autoCheckUpdates, cfg.lastUpdateCheck]);

  const save = (next: AppConfig) => {
    setCfg(next);
    document.documentElement.setAttribute("data-theme", next.theme || "karanlik");
    void updateConfig(next);
  };

  const denetle = async () => {
    setDurum({ kind: "checking" });
    try {
      const u = await checkForUpdate();
      save({ ...cfg, lastUpdateCheck: Date.now() });
      if (!u) return setDurum({ kind: "none" });
      setDurum({ kind: "downloading", version: u.version, percent: null });
      await downloadAndInstall((percent) => setDurum({ kind: "downloading", version: u.version, percent }));
      setDurum({ kind: "ready", version: u.version });
    } catch (e) {
      setDurum({ kind: "error", message: String(e) });
    }
  };

  const lang = cfg.language;
  const logo = <img src="/logo.png" alt="" />;

  const aiAyarIcerik = (
    <AyarBolumu baslik="Yapay Zekâ Sağlayıcısı" aciklama="Ollama ile tamamen yerel veya kendi API anahtarınızla bulut modelleri kullanın.">
      <AyarSatiri etiket={t(lang, "aiProvider")}>
        <Secim
          deger={cfg.aiProvider}
          secenekler={PROVIDERS}
          onDegis={(v) => {
            const p = v as AiProvider;
            const defaultModel =
              p === "ollama" ? "llama3.2" : p === "gemini" ? "gemini-2.0-flash" : p === "openai" ? "gpt-4o-mini" : "claude-3-5-haiku-latest";
            save({ ...cfg, aiProvider: p, aiModel: defaultModel });
          }}
          etiket={t(lang, "aiProvider")}
        />
      </AyarSatiri>
      <AyarSatiri etiket={t(lang, "aiModel")}>
        <input
          type="text"
          className="at-text-input"
          value={cfg.aiModel}
          onChange={(e) => save({ ...cfg, aiModel: e.target.value })}
        />
      </AyarSatiri>
      {cfg.aiProvider === "ollama" && (
        <AyarSatiri etiket={t(lang, "ollamaUrl")}>
          <input
            type="text"
            className="at-text-input"
            value={cfg.ollamaUrl}
            onChange={(e) => save({ ...cfg, ollamaUrl: e.target.value })}
          />
        </AyarSatiri>
      )}
      {cfg.aiProvider === "openai" && (
        <AyarSatiri etiket={`OpenAI ${t(lang, "apiKey")}`}>
          <input
            type="password"
            className="at-text-input"
            value={cfg.openaiKey}
            placeholder="sk-..."
            onChange={(e) => save({ ...cfg, openaiKey: e.target.value })}
          />
        </AyarSatiri>
      )}
      {cfg.aiProvider === "gemini" && (
        <AyarSatiri etiket={`Gemini ${t(lang, "apiKey")}`}>
          <input
            type="password"
            className="at-text-input"
            value={cfg.geminiKey}
            placeholder="AIza..."
            onChange={(e) => save({ ...cfg, geminiKey: e.target.value })}
          />
        </AyarSatiri>
      )}
      {cfg.aiProvider === "anthropic" && (
        <AyarSatiri etiket={`Anthropic ${t(lang, "apiKey")}`}>
          <input
            type="password"
            className="at-text-input"
            value={cfg.anthropicKey}
            placeholder="sk-ant-..."
            onChange={(e) => save({ ...cfg, anthropicKey: e.target.value })}
          />
        </AyarSatiri>
      )}
      <AyarSatiri etiket={t(lang, "voiceLang")}>
        <Secim
          deger={cfg.voiceLang}
          secenekler={VOICE_LANGS}
          onDegis={(v) => save({ ...cfg, voiceLang: v })}
          etiket={t(lang, "voiceLang")}
        />
      </AyarSatiri>
    </AyarBolumu>
  );

  const yanOgeler = [
    { id: NAV_ASISTAN, ad: t(lang, "navAssistant"), simge: Sparkles },
    { id: NAV_GORSEL, ad: t(lang, "navImages"), simge: ImageIcon },
    { id: NAV_PDF, ad: t(lang, "navPdf"), simge: FileText },
    { id: NAV_GELISTIRICI, ad: t(lang, "navDev"), simge: Code2 },
    { id: NAV_METIN, ad: t(lang, "navText"), simge: Languages },
  ];

  return (
    <UygulamaKabugu
      kip="tam"
      uygulama={t(lang, "appName")}
      simge={logo}
      surum={sade(SURUM)}
      yan={<YanMenu ogeler={yanOgeler} aktif={sayfa} onSec={setSayfa} dil={lang} />}
      durum={<span>{t(lang, "privacyNote")}</span>}
    >
      {sayfa === NAV_ASISTAN && (
        <AsistanPanel
          config={cfg}
          onOpenAiSettings={() => setSayfa(YAN_AYARLAR)}
        />
      )}
      {sayfa === NAV_GORSEL && <GorselPanel />}
      {sayfa === NAV_PDF && <PdfPanel />}
      {sayfa === NAV_GELISTIRICI && <GelistiriciPanel />}
      {sayfa === NAV_METIN && <MetinPanel config={cfg} />}

      {sayfa === YAN_AYARLAR && (
        <AyarlarSayfasi
          dil={lang}
          tema={<TemaBolumu tema={(cfg.theme || "karanlik") as AyarTemaId} onDegis={(v) => save({ ...cfg, theme: v })} dil={lang} />}
          genel={
            <GenelBolumu
              onDil={(v) => save({ ...cfg, language: v })}
              giristeBaslat={cfg.startAtLogin}
              onGiristeBaslat={(v) => save({ ...cfg, startAtLogin: v })}
              dil={lang}
            />
          }
          ozel={[
            {
              id: "ai",
              tur: "gelismis",
              ad: t(lang, "aiSettingsTab"),
              icerik: aiAyarIcerik,
            },
          ]}
        />
      )}

      {sayfa === YAN_HAKKINDA && (
        <HakkindaSayfasi
          uygulama={t(lang, "appName")}
          simge={logo}
          surum={sade(SURUM)}
          aciklama={t(lang, "appDesc")}
          depoUrl={REPO_URL}
          sozlesmeUrl={SOZLESME_URL}
          ucuncuTaraf={UCUNCU_TARAF}
          dil={lang}
          guncelleme={
            <GuncellemeKarti
              otomatik={cfg.autoCheckUpdates}
              onOtomatik={(v) => save({ ...cfg, autoCheckUpdates: v })}
              durum={durum}
              onDenetle={() => void denetle()}
              onYenidenBaslat={() => void restart()}
              dil={lang}
            />
          }
        />
      )}
    </UygulamaKabugu>
  );
};
