import React, { useRef, useState } from "react";
import jsQR from "jsqr";
import { Copy, FileCheck, Fingerprint, Key, KeyRound, QrCode, ShieldCheck, Trash2, Upload } from "lucide-react";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, AyarSatiri, Dugme, Kart, Kaydirici, Secim } from "./ayarlar";

type SecTool = "password" | "keygen" | "uuid" | "hash" | "jwt" | "qrread";

const SEC_TOOLS: Array<AracTanimi<SecTool>> = [
  { id: "password", baslik: "Şifre Üretici", aciklama: "Kriptografik rastgele, güçlü parolalar oluştur.", ikon: KeyRound },
  { id: "keygen", baslik: "Tek Seferlik Anahtar", aciklama: "32–512 bit anahtar üret; hiçbir yere kaydedilmez.", ikon: Key },
  { id: "uuid", baslik: "UUID v4 Üretici", aciklama: "Tekli veya toplu standart v4 UUID kimlikleri üret.", ikon: Fingerprint },
  { id: "hash", baslik: "SHA-256 / 512 Özet", aciklama: "Metin veya dosya için kriptografik hash hesapla.", ikon: FileCheck },
  { id: "jwt", baslik: "JWT Çözümleyici", aciklama: "JSON Web Token başlık ve içeriğini yerel olarak çöz.", ikon: ShieldCheck },
  { id: "qrread", baslik: "QR Kod Okuyucu", aciklama: "Görseldeki QR kodunu internetsiz olarak oku.", ikon: QrCode },
];

const BIT_OPTS = [
  { value: "32", label: "32-bit (4 bayt)" },
  { value: "64", label: "64-bit (8 bayt)" },
  { value: "128", label: "128-bit (16 bayt)" },
  { value: "256", label: "256-bit (32 bayt)" },
  { value: "512", label: "512-bit (64 bayt)" },
];

export const GuvenlikPanel: React.FC = () => {
  const [tool, setTool] = useState<SecTool | null>(null);
  const [pwLen, setPwLen] = useState(20);
  const [keyBits, setKeyBits] = useState("256");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const copyOut = async (txt: string) => {
    await navigator.clipboard.writeText(txt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const genPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-";
    const arr = new Uint32Array(pwLen);
    crypto.getRandomValues(arr);
    setOutput(Array.from(arr, (x) => chars[x % chars.length]).join(""));
  };

  const genEphemeralKey = () => {
    const bits = Number(keyBits) || 256;
    const bytes = new Uint8Array(bits / 8);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const b64 = btoa(String.fromCharCode(...bytes));
    const b64url = b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    setOutput(`${bits}-bit Tek Seferlik Anahtar (kaydedilmez):\n\nHEX:\n${hex}\n\nBase64:\n${b64}\n\nBase64URL:\n${b64url}`);
  };

  const hashBytes = async (buf: ArrayBuffer, algo: "SHA-256" | "SHA-512", label: string) => {
    const digest = await crypto.subtle.digest(algo, buf);
    const hex = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
    setOutput(`${label} (${algo}):\n${hex}`);
  };

  const decodeJwt = () => {
    try {
      const parts = input.trim().split(".");
      if (parts.length < 2) throw new Error("Geçerli JWT (header.payload.sig) girin.");
      const dec = (s: string) => JSON.parse(atob(s.replace(/-/g, "+").replace(/_/g, "/")));
      setOutput(JSON.stringify({ header: dec(parts[0]), payload: dec(parts[1]) }, null, 2));
    } catch (e) {
      setOutput(`JWT Hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const readQrFromFile = async (file: File) => {
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("Görsel yüklenemedi."));
        img.src = url;
      });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) throw new Error("Canvas oluşturulamadı.");
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, c.width, c.height);
      const code = jsQR(data.data, data.width, data.height);
      setOutput(code ? code.data : "Görselde QR kod bulunamadı.");
    } catch (e) {
      setOutput(`QR okuma hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const activeMeta = SEC_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Güvenlik Araçları"
        aciklama="Kullanmak istediğin güvenlik aracını seç; hiçbir veri cihaz dışına çıkmaz veya kaydedilmez."
        araclar={SEC_TOOLS}
        onSec={(id) => { setOutput(""); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Güvenlik Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setOutput(""); setTool(null); }}
      />
      {(tool === "password" || tool === "keygen") && (
        <AyarBolumu>
          {tool === "password" && (
            <AyarSatiri etiket={`Şifre Uzunluğu (${pwLen} karakter)`}>
              <Kaydirici min={8} max={64} adim={2} deger={pwLen} onDegis={setPwLen} etiket="Uzunluk" />
            </AyarSatiri>
          )}
          {tool === "keygen" && (
            <AyarSatiri etiket="Anahtar Uzunluğu" aciklama="Üretilen anahtarlar hiçbir yere kaydedilmez.">
              <Secim deger={keyBits} secenekler={BIT_OPTS} onDegis={setKeyBits} etiket="Bit" />
            </AyarSatiri>
          )}
        </AyarBolumu>
      )}

      {tool === "password" ? (
        <Kart>
          <div className="at-toolbar">
            <Dugme gorunum="birincil" simge={KeyRound} onClick={genPassword}>Güçlü Şifre Üret</Dugme>
            {output && <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>}
          </div>
        </Kart>
      ) : tool === "keygen" ? (
        <Kart>
          <div className="at-toolbar">
            <Dugme gorunum="birincil" simge={Key} onClick={genEphemeralKey}>Tek Seferlik Anahtar Üret</Dugme>
            {output && (
              <div className="at-actions">
                <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>
                <Dugme gorunum="tehlike" simge={Trash2} onClick={() => setOutput("")}>Bellekten Sil</Dugme>
              </div>
            )}
          </div>
        </Kart>
      ) : tool === "uuid" ? (
        <Kart>
          <div className="at-toolbar">
            <div className="at-actions">
              <Dugme gorunum="birincil" simge={Fingerprint} onClick={() => setOutput(crypto.randomUUID())}>1 UUID Üret</Dugme>
              <Dugme gorunum="ikincil" onClick={() => setOutput(Array.from({ length: 5 }, () => crypto.randomUUID()).join("\n"))}>5 UUID</Dugme>
              <Dugme gorunum="ikincil" onClick={() => setOutput(Array.from({ length: 20 }, () => crypto.randomUUID()).join("\n"))}>20 UUID</Dugme>
            </div>
            {output && <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>}
          </div>
        </Kart>
      ) : tool === "qrread" ? (
        <Kart>
          <div className="at-toolbar">
            <input ref={fileRef} type="file" className="at-hidden" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void readQrFromFile(f); e.target.value = ""; }} />
            <Dugme gorunum="birincil" simge={Upload} onClick={() => fileRef.current?.click()}>QR Görseli Seç</Dugme>
            {output && <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>}
          </div>
        </Kart>
      ) : (
        <Kart>
          <textarea className="at-textarea at-mono" rows={5} value={input} onChange={(e) => setInput(e.target.value)} placeholder={tool === "jwt" ? "eyJhbGciOi..." : "Özetlenecek metni girin veya dosya seçin…"} />
          <div className="at-composer-bar">
            <div className="at-chips">
              {tool === "hash" && (
                <>
                  <input ref={fileRef} type="file" className="at-hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.arrayBuffer().then((b) => hashBytes(b, "SHA-256", f.name)); e.target.value = ""; }} />
                  <Dugme gorunum="birincil" onClick={() => void hashBytes(new TextEncoder().encode(input).buffer, "SHA-256", "Metin")}>Metin SHA-256</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => void hashBytes(new TextEncoder().encode(input).buffer, "SHA-512", "Metin")}>Metin SHA-512</Dugme>
                  <Dugme gorunum="ikincil" simge={Upload} onClick={() => fileRef.current?.click()}>Dosya SHA-256</Dugme>
                </>
              )}
              {tool === "jwt" && <Dugme gorunum="birincil" onClick={decodeJwt}>JWT Çöz</Dugme>}
            </div>
            {output && <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyOut(output)}>{copied ? "Kopyalandı" : "Kopyala"}</Dugme>}
          </div>
        </Kart>
      )}

      {output && <Kart><pre className="at-msg-body at-mono">{output}</pre></Kart>}
    </div>
  );
};
