import React, { useEffect, useState } from "react";
import { ArrowLeftRight, Braces, FileText, Film, Grid, Image as ImageIcon, Languages, Music, PenTool, Search, ShieldCheck } from "lucide-react";
import { getConfig, onConfigChanged, updateConfig } from "./api/tauri";
import { CizimPanel } from "./components/CizimPanel";
import { DigerPanel } from "./components/DigerPanel";
import { DonusturPanel } from "./components/DonusturPanel";
import { GorselPanel } from "./components/GorselPanel";
import { GuvenlikPanel } from "./components/GuvenlikPanel";
import { MetinPanel } from "./components/MetinPanel";
import { PdfPanel } from "./components/PdfPanel";
import { SesPanel } from "./components/SesPanel";
import { VeriPanel } from "./components/VeriPanel";
import { VideoPanel } from "./components/VideoPanel";
import {
  AyarBolumu,
  AyarlarSayfasi,
  AyarSatiri,
  Dugme,
  GenelBolumu,
  GuncellemeKarti,
  HakkindaSayfasi,
  Kart,
  Secim,
  TemaBolumu,
  UygulamaKabugu,
  YanMenu,
  YAN_AYARLAR,
  YAN_HAKKINDA,
  type AyarTemaId,
} from "./components/ayarlar";
import { t } from "./i18n";
import type { WhisperModelId } from "./services/whisper";
import { DEFAULT_CONFIG, type AppConfig } from "./types/app";
import { checkForUpdate, downloadAndInstall, gunGectiMi, restart, sade, type UpdateState } from "./updater";

const SURUM = "0.0.1";
const REPO_URL = "https://github.com/tarusatolye/atolye";
const SOZLESME_URL = `${REPO_URL}/blob/main/KULLANIM-SOZLESMESI.md`;
const UCUNCU_TARAF = [
  { ad: "Tauri", lisans: "Apache-2.0 / MIT", url: "https://github.com/tauri-apps/tauri" },
  { ad: "React", lisans: "MIT", url: "https://github.com/facebook/react" },
  { ad: "Transformers.js (Whisper + OPUS-MT)", lisans: "Apache-2.0 / MIT", url: "https://github.com/huggingface/transformers.js" },
  { ad: "pdf-lib", lisans: "MIT", url: "https://github.com/Hopding/pdf-lib" },
  { ad: "lucide-react", lisans: "ISC", url: "https://github.com/lucide-icons/lucide" },
  { ad: "Tailwind CSS", lisans: "MIT", url: "https://github.com/tailwindlabs/tailwindcss" },
];

const WHISPER_MODELS = [
  { value: "onnx-community/whisper-tiny", label: "Whisper Tiny (Hızlı · ~40 MB)" },
  { value: "onnx-community/whisper-base", label: "Whisper Base (Daha Doğru · ~75 MB)" },
];

const VOICE_LANGS = [
  { value: "tr-TR", label: "Türkçe (tr-TR)" },
  { value: "en-US", label: "English (en-US)" },
];

const NAV_DONUSTUR = "donustur";
const NAV_PDF = "pdf";
const NAV_GORSEL = "gorsel";
const NAV_CIZIM = "cizim";
const NAV_SES = "ses";
const NAV_VIDEO = "video";
const NAV_METIN = "metin";
const NAV_VERI = "veri";
const NAV_GUVENLIK = "guvenlik";
const NAV_DIGER = "diger";

const SEARCH_INDEX = [
  { label: "Evrensel Dönüştürücü (FileConverter / Nashi)", page: NAV_DONUSTUR },
  { label: "PDF Birleştir / Böl / Döndür / İmza / Filigran / Temizle", page: NAV_PDF },
  { label: "Görsel Dönüştür / Kırp / Filtre / Filigran / Favicon / Palet", page: NAV_GORSEL },
  { label: "Çizim & Diyagram (Excalidraw)", page: NAV_CIZIM },
  { label: "Ses Kırpma / Videodan Ses / Whisper Deşifre / Ton / Kayıt", page: NAV_SES },
  { label: "Video Kurgu / Kırp (In-Out) / Kare Yakala / Ekran Kaydı", page: NAV_VIDEO },
  { label: "Metin Çeviri (OPUS-MT) / Whisper Dikte / Diff", page: NAV_METIN },
  { label: "Veri: JSON / CSV / Regex / Base64 / Zaman / Renk / Birim", page: NAV_VERI },
  { label: "Güvenlik: Şifre / SHA-256 / JWT / QR Okuyucu", page: NAV_GUVENLIK },
  { label: "Diğer: QR Üretici / KDV / IBAN / Zamanlayıcı", page: NAV_DIGER },
];

export const App: React.FC = () => {
  const [cfg, setCfg] = useState<AppConfig>(DEFAULT_CONFIG);
  const [sayfa, setSayfa] = useState<string>(NAV_PDF);
  const [durum, setDurum] = useState<UpdateState>({ kind: "idle" });
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
        setCmdQuery("");
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleGlobalDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setDroppedFile(file);
    if (file.type === "application/pdf" || file.name.endsWith(".pdf")) setSayfa(NAV_PDF);
    else if (file.type.startsWith("image/")) setSayfa(NAV_GORSEL);
    else if (file.type.startsWith("audio/")) setSayfa(NAV_SES);
    else if (file.type.startsWith("video/")) setSayfa(NAV_VIDEO);
    else if (file.name.endsWith(".json") || file.name.endsWith(".csv")) setSayfa(NAV_VERI);
    else setSayfa(NAV_METIN);
  };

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

  const modelAyarIcerik = (
    <AyarBolumu
      baslik="Açık Kaynak Yerel Modeller (Whisper + OPUS-MT)"
      aciklama="İlk kullanımda cihaz önbelleğine indirilir; sonrasında tamamen internetsiz çalışır."
    >
      <AyarSatiri etiket={t(lang, "whisperModel")}>
        <Secim
          deger={cfg.whisperModel}
          secenekler={WHISPER_MODELS}
          onDegis={(v) => save({ ...cfg, whisperModel: v as WhisperModelId })}
          etiket={t(lang, "whisperModel")}
        />
      </AyarSatiri>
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
    { id: NAV_DONUSTUR, ad: t(lang, "navConvert"), simge: ArrowLeftRight },
    { id: NAV_PDF, ad: t(lang, "navPdf"), simge: FileText },
    { id: NAV_GORSEL, ad: t(lang, "navImages"), simge: ImageIcon },
    { id: NAV_CIZIM, ad: t(lang, "navDraw"), simge: PenTool },
    { id: NAV_SES, ad: t(lang, "navAudio"), simge: Music },
    { id: NAV_VIDEO, ad: t(lang, "navVideo"), simge: Film },
    { id: NAV_METIN, ad: t(lang, "navText"), simge: Languages },
    { id: NAV_VERI, ad: t(lang, "navData"), simge: Braces },
    { id: NAV_GUVENLIK, ad: t(lang, "navSecurity"), simge: ShieldCheck },
    { id: NAV_DIGER, ad: t(lang, "navOther"), simge: Grid },
  ];

  const filteredSearch = SEARCH_INDEX.filter((x) => x.label.toLowerCase().includes(cmdQuery.toLowerCase()));

  return (
    <div className="at-root-drop" onDragOver={(e) => e.preventDefault()} onDrop={handleGlobalDrop}>
    <UygulamaKabugu
      kip="tam"
      uygulama={t(lang, "appName")}
      simge={logo}
      surum={sade(SURUM)}
      yan={
        <div className="at-yan-wrap">
          <Dugme gorunum="ikincil" className="at-yan-ara" simge={Search} onClick={() => { setCmdOpen(true); setCmdQuery(""); }}>{t(lang, "searchTools")}</Dugme>
          <YanMenu ogeler={yanOgeler} aktif={sayfa} onSec={setSayfa} dil={lang} />
        </div>
      }
      durum={<span>{t(lang, "privacyNote")}</span>}
    >
      {cmdOpen && (
        <div className="at-cmd-backdrop" onClick={() => setCmdOpen(false)}>
          <Kart className="at-cmd-box">
            <div className="at-stack" onClick={(e) => e.stopPropagation()}>
              <input autoFocus className="at-text-input" value={cmdQuery} onChange={(e) => setCmdQuery(e.target.value)} placeholder="Araç veya grup ara…" />
              <div className="at-file-list">
                {filteredSearch.map((item) => (
                  <Dugme key={item.page} gorunum="ikincil" onClick={() => { setSayfa(item.page); setCmdOpen(false); }}>
                    {item.label}
                  </Dugme>
                ))}
              </div>
            </div>
          </Kart>
        </div>
      )}
      {sayfa === NAV_DONUSTUR && <DonusturPanel initialFile={droppedFile} />}
      {sayfa === NAV_PDF && <PdfPanel initialFile={droppedFile} />}
      {sayfa === NAV_GORSEL && <GorselPanel initialFile={droppedFile} />}
      {sayfa === NAV_CIZIM && <CizimPanel theme={cfg.theme} lang={lang} />}
      {sayfa === NAV_SES && <SesPanel whisperModel={cfg.whisperModel} voiceLang={cfg.voiceLang} initialFile={droppedFile} />}
      {sayfa === NAV_VIDEO && <VideoPanel whisperModel={cfg.whisperModel} voiceLang={cfg.voiceLang} initialFile={droppedFile} />}
      {sayfa === NAV_METIN && <MetinPanel config={cfg} />}
      {sayfa === NAV_VERI && <VeriPanel />}
      {sayfa === NAV_GUVENLIK && <GuvenlikPanel />}
      {sayfa === NAV_DIGER && <DigerPanel />}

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
              icerik: modelAyarIcerik,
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
    </div>
  );
};
