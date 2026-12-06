import React, { useState } from "react";
import { Copy, Languages, ShieldAlert, Sparkles } from "lucide-react";
import { askAssistant } from "../services/ai";
import type { AppConfig } from "../types/app";
import { AyarBolumu, Dugme, Kart } from "./ayarlar";

interface Props {
  config: AppConfig;
}

export const MetinPanel: React.FC<Props> = ({ config }) => {
  const [text, setText] = useState("");
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;
  const lines = text ? text.split(/\r?\n/).length : 0;
  const readMin = Math.max(1, Math.ceil(words / 200));

  const redactSensitive = () => {
    const cleaned = text
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[E-POSTA]")
      .replace(/\b(?:\+?90|0)?\s?\(?5\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}\b/g, "[TELEFON]")
      .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, "[IP]");
    setText(cleaned);
  };

  const runAi = async (instruction: string) => {
    if (!text.trim()) return;
    setBusy(true);
    setAiResult(null);
    try {
      const res = await askAssistant(config, [{ role: "user", content: `${instruction}\n\n${text}` }]);
      setAiResult(res);
    } catch (e) {
      setAiResult(`Hata: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="at-stack">
      <AyarBolumu
        baslik="Metin, Temizleme & Çeviri"
        aciklama={`${words} kelime · ${chars} karakter · ${lines} satır · ~${words ? readMin : 0} dk okuma`}
      >
        <div className="at-chips">
          <Dugme gorunum="ikincil" onClick={() => setText((s) => s.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim())}>
            Boşlukları Temizle
          </Dugme>
          <Dugme gorunum="ikincil" onClick={() => setText((s) => Array.from(new Set(s.split(/\r?\n/))).join("\n"))}>
            Tekrar Satırları Sil
          </Dugme>
          <Dugme gorunum="ikincil" onClick={() => setText((s) => s.toLocaleUpperCase("tr-TR"))}>
            BÜYÜK HARF
          </Dugme>
          <Dugme gorunum="ikincil" onClick={() => setText((s) => s.toLocaleLowerCase("tr-TR"))}>
            küçük harf
          </Dugme>
          <Dugme gorunum="ikincil" simge={ShieldAlert} onClick={redactSensitive}>
            Hassas Bilgi Maskele
          </Dugme>
        </div>
      </AyarBolumu>

      <Kart>
        <textarea
          className="at-textarea"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Metninizi buraya yapıştırın…"
        />
        <div className="at-composer-bar">
          <div className="at-chips">
            <Dugme
              gorunum="birincil"
              simge={Languages}
              disabled={busy || !text.trim()}
              onClick={() => void runAi("Aşağıdaki metni doğal şekilde çevir (Türkçeyse İngilizceye, değilse Türkçeye):")}
            >
              {busy ? "Çevriliyor…" : "AI ile Çevir (TR ↔ EN)"}
            </Dugme>
            <Dugme
              gorunum="ikincil"
              simge={Sparkles}
              disabled={busy || !text.trim()}
              onClick={() => void runAi("Aşağıdaki metni Türkçe olarak kısa maddelerle özetle:")}
            >
              Özetle
            </Dugme>
          </div>
          <Dugme gorunum="ikincil" simge={Copy} onClick={() => void navigator.clipboard.writeText(text)}>
            Kopyala
          </Dugme>
        </div>
      </Kart>

      {aiResult && (
        <Kart>
          <pre className="at-msg-body">{aiResult}</pre>
        </Kart>
      )}
    </div>
  );
};
