import React, { useMemo, useRef, useState } from "react";
import { ArrowRightLeft, Copy, Eraser, GitCompare, Languages, Mic, MicOff, ShieldAlert } from "lucide-react";
import { translateLocal, type TranslateDirection } from "../services/translate";
import { blobTo16kMono, transcribeAudio16k } from "../services/whisper";
import type { AppConfig } from "../types/app";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, Dugme, Kart, SimgeDugmesi } from "./ayarlar";

type TextTool = "translate" | "diff";

const TEXT_TOOLS: Array<AracTanimi<TextTool>> = [
  { id: "translate", baslik: "Yerel Çeviri & Dikte", aciklama: "OPUS-MT (TR ↔ EN) çeviri, Whisper dikte ve hassas bilgi maskeleme.", ikon: Languages },
  { id: "diff", baslik: "Metin Farkı (Diff)", aciklama: "İki metni veya belgeyi satır satır karşılaştır.", ikon: GitCompare },
];

interface Props {
  config: AppConfig;
}

export const MetinPanel: React.FC<Props> = ({ config }) => {
  const [tool, setTool] = useState<TextTool | null>(null);
  const [text, setText] = useState("");
  const [textB, setTextB] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const readMin = Math.max(1, Math.ceil(words / 200));

  const diffRows = useMemo(() => {
    if (tool !== "diff") return [];
    const a = text.split(/\r?\n/);
    const b = textB.split(/\r?\n/);
    const max = Math.max(a.length, b.length);
    const out: Array<{ idx: number; kind: "same" | "changed"; left: string; right: string }> = [];
    for (let i = 0; i < max; i++) {
      const l = a[i] ?? "";
      const r = b[i] ?? "";
      out.push({ idx: i + 1, kind: l === r ? "same" : "changed", left: l, right: r });
    }
    return out;
  }, [tool, text, textB]);

  const redactSensitive = () => {
    const cleaned = text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[E-POSTA]")
      .replace(/\b(?:\+?90|0)?\s?\(?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, "[TELEFON]")
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[IP]");
    setText(cleaned);
  };

  const runTranslate = async (dir: TranslateDirection) => {
    if (!text.trim()) return;
    setBusy(true);
    setResult(null);
    setStatus(null);
    try {
      const translated = await translateLocal(text, dir, setStatus);
      setResult(translated);
      setStatus("Çeviri tamamlandı (OPUS-MT · %100 yerel).");
    } catch (e) {
      setStatus(`Çeviri hatası: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = async () => {
    if (listening && recorderRef.current) {
      recorderRef.current.stop();
      return;
    }
    setStatus(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setListening(false);
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
          const samples = await blobTo16kMono(blob);
          const spoken = await transcribeAudio16k(samples, { lang: config.voiceLang, model: config.whisperModel, onStatus: setStatus });
          if (spoken) setText((prev) => (prev ? `${prev} ${spoken}` : spoken));
          setStatus(null);
        } catch (err) {
          setStatus(`Whisper hatası: ${err instanceof Error ? err.message : String(err)}`);
        }
      };
      recorderRef.current = mr;
      mr.start();
      setListening(true);
      setStatus("Mikrofon dinleniyor (durdurmak için tekrar tıklayın)…");
    } catch (e) {
      setListening(false);
      setStatus(`Mikrofon açılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const activeMeta = TEXT_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Metin & Çeviri"
        aciklama="Kullanmak istediğin metin aracını seç; çeviri ve dikte cihazında yerel çalışır."
        araclar={TEXT_TOOLS}
        onSec={(id) => { setResult(null); setStatus(null); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Metin Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setResult(null); setStatus(null); setTool(null); }}
      />
      {tool === "translate" && (
        <AyarBolumu aciklama={`${words} kelime · ${chars} karakter · ${lines} satır · ~${words ? readMin : 0} dk okuma`}>
          <div className="at-chips">
            <Dugme gorunum="ikincil" simge={Eraser} onClick={() => setText((s) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim())}>Boşlukları Temizle</Dugme>
            <Dugme gorunum="ikincil" onClick={() => setText((s) => Array.from(new Set(s.split(/\r?\n/))).join("\n"))}>Tekrar Satırları Sil</Dugme>
            <Dugme gorunum="ikincil" onClick={() => setText((s) => s.toLocaleUpperCase("tr-TR"))}>BÜYÜK HARF</Dugme>
            <Dugme gorunum="ikincil" onClick={() => setText((s) => s.toLocaleLowerCase("tr-TR"))}>küçük harf</Dugme>
            <Dugme gorunum="ikincil" simge={ShieldAlert} onClick={redactSensitive}>Hassas Bilgi Maskele</Dugme>
          </div>
        </AyarBolumu>
      )}

      {tool === "translate" && (
        <Kart>
          <textarea className="at-textarea" rows={7} value={text} onChange={(e) => setText(e.target.value)} placeholder="Metninizi yazın, yapıştırın veya mikrofonla yerel Whisper diktesi yapın…" />
          <div className="at-composer-bar">
            <div className="at-chips">
              <SimgeDugmesi simge={listening ? MicOff : Mic} etiket={listening ? "Dinlemeyi durdur" : "Yerel Whisper ile sesli dikte"} onClick={() => void toggleVoice()} />
              <Dugme gorunum="birincil" simge={Languages} disabled={busy || !text.trim()} onClick={() => void runTranslate("tr-en")}>{busy ? "Çevriliyor…" : "Türkçe → İngilizce"}</Dugme>
              <Dugme gorunum="ikincil" simge={ArrowRightLeft} disabled={busy || !text.trim()} onClick={() => void runTranslate("en-tr")}>İngilizce → Türkçe</Dugme>
            </div>
            <Dugme gorunum="ikincil" simge={Copy} onClick={() => void navigator.clipboard.writeText(text)}>Kopyala</Dugme>
          </div>
        </Kart>
      )}

      {tool === "diff" && (
        <>
          <div className="at-split-grid">
            <Kart><textarea className="at-textarea at-mono" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="1. Metin (Eski)…" /></Kart>
            <Kart><textarea className="at-textarea at-mono" rows={8} value={textB} onChange={(e) => setTextB(e.target.value)} placeholder="2. Metin (Yeni)…" /></Kart>
          </div>
          <Kart>
            <div className="at-file-list">
              {diffRows.filter((r) => r.kind === "changed").length === 0 ? (
                <span>İki metin birebir aynı.</span>
              ) : (
                diffRows.filter((r) => r.kind === "changed").map((r) => (
                  <div key={r.idx} className="at-file-row">
                    <span className="at-mono">Satır {r.idx}: "{r.left}" → "{r.right}"</span>
                  </div>
                ))
              )}
            </div>
          </Kart>
        </>
      )}

      {status && <Kart><span>{status}</span></Kart>}

      {result && tool === "translate" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar"><strong>Çeviri Sonucu</strong><Dugme gorunum="ikincil" simge={Copy} onClick={() => void navigator.clipboard.writeText(result)}>Kopyala</Dugme></div>
            <pre className="at-msg-body">{result}</pre>
          </div>
        </Kart>
      )}
    </div>
  );
};
