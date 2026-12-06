import React, { useState } from "react";
import { Copy, KeyRound, RefreshCw } from "lucide-react";
import { AyarBolumu, AyarSatiri, Dugme, Kart, Secim } from "./ayarlar";

type DevTool = "json" | "regex" | "jwt" | "base64" | "timestamp" | "security";

const TOOLS = [
  { value: "json", label: "JSON Biçimlendir & Doğrula" },
  { value: "regex", label: "Regex Testi" },
  { value: "jwt", label: "JWT Çözümleyici" },
  { value: "base64", label: "Base64 & URL Kodla / Çöz" },
  { value: "timestamp", label: "Unix Zaman Damgası" },
  { value: "security", label: "Şifre Üretici & SHA-256" },
];

export const GelistiriciPanel: React.FC = () => {
  const [tool, setTool] = useState<DevTool>("json");
  const [input, setInput] = useState('{"uygulama":"tarus Atölye","yerel":true,"surum":"0.1.0"}');
  const [output, setOutput] = useState("");
  const [pattern, setPattern] = useState("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
  const [flags, setFlags] = useState("g");
  const [copied, setCopied] = useState(false);

  const copyOut = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const runJson = (minify: boolean) => {
    try {
      const parsed = JSON.parse(input);
      setOutput(JSON.stringify(parsed, null, minify ? 0 : 2));
    } catch (e) {
      setOutput(`JSON Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const runRegex = () => {
    try {
      const re = new RegExp(pattern, flags);
      const matches = Array.from(input.matchAll(re.global ? re : new RegExp(pattern, flags + "g")));
      setOutput(
        matches.length
          ? `${matches.length} eşleşme:\n` + matches.map((m, i) => `${i + 1}. "${m[0]}" (konum ${m.index})`).join("\n")
          : "Eşleşme bulunamadı."
      );
    } catch (e) {
      setOutput(`Regex Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const decodeJwt = () => {
    try {
      const parts = input.trim().split(".");
      if (parts.length < 2) throw new Error("Geçerli bir JWT (header.payload.sig) girin.");
      const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/")));
      setOutput(JSON.stringify({ header: dec(parts[0]), payload: dec(parts[1]) }, null, 2));
    } catch (e) {
      setOutput(`JWT Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const genPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-";
    const arr = new Uint32Array(20);
    crypto.getRandomValues(arr);
    setOutput(Array.from(arr, (x) => chars[x % chars.length]).join(""));
  };

  const computeSha = async (algo: "SHA-256" | "SHA-512") => {
    const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(input));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    setOutput(`${algo}:\n${hex}`);
  };

  return (
    <div className="at-stack">
      <AyarBolumu baslik="Geliştirici & Güvenlik Araçları" aciklama="Tamamı cihazınızda yerel WebCrypto ve JS motoruyla çalışır.">
        <AyarSatiri etiket="Araç Seçin">
          <Secim deger={tool} secenekler={TOOLS} onDegis={(v) => { setTool(v as DevTool); setOutput(""); }} etiket="Araç" />
        </AyarSatiri>
        {tool === "regex" && (
          <AyarSatiri etiket="Desen & Bayraklar">
            <div className="at-dim-row">
              <input className="at-text-input" value={pattern} onChange={(e) => setPattern(e.target.value)} />
              <input className="at-num-input" value={flags} onChange={(e) => setFlags(e.target.value)} />
            </div>
          </AyarSatiri>
        )}
      </AyarBolumu>

      <Kart>
        <textarea
          className="at-textarea at-mono"
          rows={6}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Girdi metni, JSON, JWT veya zaman damgası…"
        />
        <div className="at-composer-bar">
          <div className="at-chips">
            {tool === "json" && (
              <>
                <Dugme gorunum="birincil" onClick={() => runJson(false)}>Biçimlendir</Dugme>
                <Dugme gorunum="ikincil" onClick={() => runJson(true)}>Küçült (Minify)</Dugme>
              </>
            )}
            {tool === "regex" && <Dugme gorunum="birincil" onClick={runRegex}>Eşleşmeleri Bul</Dugme>}
            {tool === "jwt" && <Dugme gorunum="birincil" onClick={decodeJwt}>JWT Çöz</Dugme>}
            {tool === "base64" && (
              <>
                <Dugme gorunum="birincil" onClick={() => setOutput(btoa(unescape(encodeURIComponent(input))))}>Base64 Kodla</Dugme>
                <Dugme gorunum="ikincil" onClick={() => { try { setOutput(decodeURIComponent(escape(atob(input.trim())))); } catch { setOutput("Geçersiz Base64"); } }}>Base64 Çöz</Dugme>
                <Dugme gorunum="ikincil" onClick={() => setOutput(encodeURIComponent(input))}>URL Kodla</Dugme>
                <Dugme gorunum="ikincil" onClick={() => { try { setOutput(decodeURIComponent(input)); } catch { setOutput("Geçersiz URL"); } }}>URL Çöz</Dugme>
              </>
            )}
            {tool === "timestamp" && (
              <>
                <Dugme gorunum="birincil" simge={RefreshCw} onClick={() => {
                  const now = Math.floor(Date.now() / 1000);
                  setInput(String(now));
                  setOutput(`Unix (sn): ${now}\nISO: ${new Date(now * 1000).toISOString()}\nYerel: ${new Date(now * 1000).toLocaleString("tr-TR")}`);
                }}>Şu An</Dugme>
                <Dugme gorunum="ikincil" onClick={() => {
                  const n = Number(input.trim());
                  if (Number.isNaN(n)) return setOutput("Geçerli sayı girin.");
                  const ms = n > 1e12 ? n : n * 1000;
                  setOutput(`ISO: ${new Date(ms).toISOString()}\nYerel: ${new Date(ms).toLocaleString("tr-TR")}`);
                }}>Tarihe Çevir</Dugme>
              </>
            )}
            {tool === "security" && (
              <>
                <Dugme gorunum="birincil" simge={KeyRound} onClick={genPassword}>20 Karakter Şifre Üret</Dugme>
                <Dugme gorunum="ikincil" onClick={() => void computeSha("SHA-256")}>SHA-256</Dugme>
                <Dugme gorunum="ikincil" onClick={() => void computeSha("SHA-512")}>SHA-512</Dugme>
              </>
            )}
          </div>
          {output && (
            <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>
              {copied ? "Kopyalandı" : "Kopyala"}
            </Dugme>
          )}
        </div>
      </Kart>

      {output && (
        <Kart>
          <pre className="at-msg-body at-mono">{output}</pre>
        </Kart>
      )}
    </div>
  );
};
