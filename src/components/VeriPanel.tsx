import React, { useState } from "react";
import { Binary, Braces, Clock, Copy, Palette, RefreshCw, Regex, Scale, Table } from "lucide-react";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, AyarSatiri, Dugme, Kart, Secim } from "./ayarlar";

type DataTool = "json" | "csv" | "regex" | "base64" | "timestamp" | "color" | "unit";

const TOOLS: Array<AracTanimi<DataTool>> = [
  { id: "json", baslik: "JSON Biçimlendir", aciklama: "JSON verisini doğrula, güzelleştir veya tek satıra küçült.", ikon: Braces },
  { id: "csv", baslik: "CSV ↔ JSON", aciklama: "Tablo verilerini CSV ve JSON arasında dönüştür.", ikon: Table },
  { id: "regex", baslik: "Regex Testi", aciklama: "Düzenli ifadeleri metin üzerinde anında test et.", ikon: Regex },
  { id: "base64", baslik: "Base64 & URL", aciklama: "Metinleri Base64 veya URL biçiminde kodla ve çöz.", ikon: Binary },
  { id: "timestamp", baslik: "Unix Zaman Damgası", aciklama: "Epoch saniyesini okunabilir ISO ve yerel tarihe çevir.", ikon: Clock },
  { id: "color", baslik: "Renk Dönüştürücü", aciklama: "HEX kodlarını RGB ve HSL değerlerine dönüştür.", ikon: Palette },
  { id: "unit", baslik: "Birim Dönüştürücü", aciklama: "Uzunluk, ağırlık, sıcaklık ve veri boyutlarını hesapla.", ikon: Scale },
];

const UNIT_OPT = [
  { value: "m-ft", label: "Metre ↔ Feet" },
  { value: "kg-lb", label: "Kilogram ↔ Pound" },
  { value: "c-f", label: "Celsius ↔ Fahrenheit" },
  { value: "mb-gb", label: "MB ↔ GB (1024)" },
];

export const VeriPanel: React.FC = () => {
  const [tool, setTool] = useState<DataTool | null>(null);
  const [input, setInput] = useState('{"uygulama":"tarus Atölye","yerel":true,"surum":"0.1.0"}');
  const [output, setOutput] = useState("");
  const [pattern, setPattern] = useState("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
  const [flags, setFlags] = useState("g");
  const [colorHex, setColorHex] = useState("ef4444");
  const [unitType, setUnitType] = useState("m-ft");
  const [unitVal, setUnitVal] = useState("100");
  const [copied, setCopied] = useState(false);

  const copyOut = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const csvToJson = () => {
    try {
      const lines = input.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length < 2) return setOutput("En az başlık + 1 satır CSV girin.");
      const headers = lines[0].split(",").map((h) => h.trim());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(",");
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = (cols[i] ?? "").trim(); });
        return obj;
      });
      setOutput(JSON.stringify(rows, null, 2));
    } catch (e) {
      setOutput(`CSV Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const jsonToCsv = () => {
    try {
      const arr = JSON.parse(input);
      if (!Array.isArray(arr) || !arr.length) return setOutput("JSON dizisi ([{...}]) girin.");
      const keys = Object.keys(arr[0]);
      const lines = [keys.join(","), ...arr.map((row) => keys.map((k) => String(row[k] ?? "")).join(","))];
      setOutput(lines.join("\n"));
    } catch (e) {
      setOutput(`JSON Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const convertColor = (hexRaw: string) => {
    const clean = hexRaw.replace(/^#/, "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return setOutput("6 haneli HEX girin (örn. ef4444).");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
      h /= 6;
    }
    setOutput([
      "HEX: " + String.fromCharCode(35) + clean.toUpperCase(),
      `RGB: ${r}, ${g}, ${b}`,
      `HSL: ${Math.round(h * 360)}°, %${Math.round(s * 100)}, %${Math.round(l * 100)}`,
    ].join("\n"));
  };

  const convertUnit = () => {
    const v = Number(unitVal);
    if (Number.isNaN(v)) return setOutput("Geçerli sayı girin.");
    if (unitType === "m-ft") setOutput(`${v} m = ${(v * 3.28084).toFixed(3)} ft\n${v} ft = ${(v / 3.28084).toFixed(3)} m`);
    else if (unitType === "kg-lb") setOutput(`${v} kg = ${(v * 2.20462).toFixed(3)} lb\n${v} lb = ${(v / 2.20462).toFixed(3)} kg`);
    else if (unitType === "c-f") setOutput(`${v} °C = ${((v * 9) / 5 + 32).toFixed(2)} °F\n${v} °F = ${(((v - 32) * 5) / 9).toFixed(2)} °C`);
    else setOutput(`${v} MB = ${(v / 1024).toFixed(4)} GB\n${v} GB = ${(v * 1024).toFixed(2)} MB`);
  };

  const activeMeta = TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Veri & Biçimlendirme"
        aciklama="Kullanmak istediğin veri aracını seç; tüm dönüşümler cihazında yerel çalışır."
        araclar={TOOLS}
        onSec={(id) => { setOutput(""); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Veri Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setOutput(""); setTool(null); }}
      />
      {(tool === "regex" || tool === "color" || tool === "unit") && (
        <AyarBolumu>
          {tool === "regex" && (
            <AyarSatiri etiket="Desen & Bayraklar">
              <div className="at-dim-row">
                <input className="at-text-input" value={pattern} onChange={(e) => setPattern(e.target.value)} />
                <input className="at-num-input" value={flags} onChange={(e) => setFlags(e.target.value)} />
              </div>
            </AyarSatiri>
          )}
          {tool === "color" && (
            <AyarSatiri etiket="HEX Kodu (# olmadan)">
              <div className="at-actions">
                <input className="at-text-input" value={colorHex} onChange={(e) => setColorHex(e.target.value)} />
                <Dugme gorunum="birincil" onClick={() => convertColor(colorHex)}>Dönüştür</Dugme>
              </div>
            </AyarSatiri>
          )}
          {tool === "unit" && (
            <>
              <AyarSatiri etiket="Birim Türü"><Secim deger={unitType} secenekler={UNIT_OPT} onDegis={setUnitType} etiket="Birim" /></AyarSatiri>
              <AyarSatiri etiket="Değer">
                <div className="at-actions">
                  <input className="at-num-input" value={unitVal} onChange={(e) => setUnitVal(e.target.value)} />
                  <Dugme gorunum="birincil" onClick={convertUnit}>Hesapla</Dugme>
                </div>
              </AyarSatiri>
            </>
          )}
        </AyarBolumu>
      )}

      {tool !== "color" && tool !== "unit" && (
        <Kart>
          <textarea className="at-textarea at-mono" rows={6} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Verinizi buraya girin…" />
          <div className="at-composer-bar">
            <div className="at-chips">
              {tool === "json" && (
                <>
                  <Dugme gorunum="birincil" onClick={() => { try { setOutput(JSON.stringify(JSON.parse(input), null, 2)); } catch (e) { setOutput(`Hata: ${e}`); } }}>Biçimlendir</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => { try { setOutput(JSON.stringify(JSON.parse(input))); } catch (e) { setOutput(`Hata: ${e}`); } }}>Küçült</Dugme>
                </>
              )}
              {tool === "csv" && (
                <>
                  <Dugme gorunum="birincil" onClick={csvToJson}>CSV → JSON</Dugme>
                  <Dugme gorunum="ikincil" onClick={jsonToCsv}>JSON → CSV</Dugme>
                </>
              )}
              {tool === "regex" && (
                <Dugme gorunum="birincil" onClick={() => {
                  try {
                    const m = Array.from(input.matchAll(new RegExp(pattern, flags.includes("g") ? flags : flags + "g")));
                    setOutput(m.length ? m.map((x, i) => `${i + 1}. "${x[0]}"`).join("\n") : "Eşleşme yok.");
                  } catch (e) { setOutput(`Regex Hatası: ${e}`); }
                }}>Eşleşmeleri Bul</Dugme>
              )}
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
                    setOutput(`Unix: ${now}\nISO: ${new Date(now * 1000).toISOString()}\nYerel: ${new Date(now * 1000).toLocaleString("tr-TR")}`);
                  }}>Şu An</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => {
                    const n = Number(input.trim());
                    if (Number.isNaN(n)) return setOutput("Sayı girin.");
                    const ms = n > 1e12 ? n : n * 1000;
                    setOutput(`ISO: ${new Date(ms).toISOString()}\nYerel: ${new Date(ms).toLocaleString("tr-TR")}`);
                  }}>Tarihe Çevir</Dugme>
                </>
              )}
            </div>
            {output && <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>}
          </div>
        </Kart>
      )}

      {output && <Kart><pre className="at-msg-body at-mono">{output}</pre></Kart>}
    </div>
  );
};
