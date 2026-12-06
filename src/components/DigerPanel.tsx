import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Calculator, Clock, Download, Play, QrCode, RotateCcw, Square } from "lucide-react";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, AyarSatiri, Dugme, Kart } from "./ayarlar";

type OtherTool = "qr" | "calc" | "timer";

const OTHER_TOOLS: Array<AracTanimi<OtherTool>> = [
  { id: "qr", baslik: "QR Kod Üretici", aciklama: "URL, metin, Wi-Fi veya IBAN için PNG/SVG QR kod üret.", ikon: QrCode },
  { id: "calc", baslik: "KDV & IBAN Kontrolü", aciklama: "KDV dahil/hariç hesapla ve Türkiye IBAN doğrula.", ikon: Calculator },
  { id: "timer", baslik: "Odak Zamanlayıcı", aciklama: "25 dk odak ve 5 dk mola sayacı.", ikon: Clock },
];

function validateTrIban(raw: string): string {
  const s = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^TR\d{24}$/.test(s)) return "Geçersiz format (TR + 24 rakam olmalı).";
  const rearranged = s.slice(4) + s.slice(0, 4);
  const numStr = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (let i = 0; i < numStr.length; i++) rem = (rem * 10 + Number(numStr[i])) % 97;
  return rem === 1 ? "Geçerli Türkiye IBAN'ı." : "IBAN kontrol basamağı hatalı.";
}

export const DigerPanel: React.FC = () => {
  const [tool, setTool] = useState<OtherTool | null>(null);
  const [qrText, setQrText] = useState("https://tarus.tr");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState("");

  const [amount, setAmount] = useState("1000");
  const [vatRate, setVatRate] = useState("20");
  const [iban, setIban] = useState("");
  const [ibanMsg, setIbanMsg] = useState<string | null>(null);

  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (tool !== "qr" || !qrText.trim()) return;
    void QRCode.toDataURL(qrText, { width: 280, margin: 2 }).then(setQrDataUrl).catch(() => {});
    void QRCode.toString(qrText, { type: "svg", margin: 2 }).then(setQrSvg).catch(() => {});
  }, [tool, qrText]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) { setRunning(false); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const numAmt = Number(amount) || 0;
  const numVat = Number(vatRate) || 0;
  const vatAdded = numAmt * (1 + numVat / 100);
  const vatBase = numAmt / (1 + numVat / 100);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const downloadData = (href: string, name: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  };

  const activeMeta = OTHER_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Diğer & İş Araçları"
        aciklama="Kullanmak istediğin aracı seç; tamamı cihazında çevrimdışı çalışır."
        araclar={OTHER_TOOLS}
        onSec={setTool}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Diğer Araçlar"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => setTool(null)}
      />

      {tool === "qr" && (
        <Kart>
          <div className="at-stack">
            <textarea className="at-textarea" rows={3} value={qrText} onChange={(e) => setQrText(e.target.value)} placeholder="URL, metin, Wi-Fi veya IBAN…" />
            <div className="at-toolbar">
              {qrDataUrl && <img src={qrDataUrl} alt="QR" className="at-qr-img" />}
              <div className="at-actions">
                {qrDataUrl && <Dugme gorunum="birincil" simge={Download} onClick={() => downloadData(qrDataUrl, "atolye-qr.png")}>PNG İndir</Dugme>}
                {qrSvg && <Dugme gorunum="ikincil" simge={Download} onClick={() => downloadData(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`, "atolye-qr.svg")}>SVG İndir</Dugme>}
              </div>
            </div>
          </div>
        </Kart>
      )}

      {tool === "calc" && (
        <>
          <AyarBolumu baslik="KDV Hesaplayıcı">
            <AyarSatiri etiket="Tutar (TL)"><input type="number" className="at-text-input" value={amount} onChange={(e) => setAmount(e.target.value)} /></AyarSatiri>
            <AyarSatiri etiket="KDV Oranı (%)"><input type="number" className="at-num-input" value={vatRate} onChange={(e) => setVatRate(e.target.value)} /></AyarSatiri>
          </AyarBolumu>
          <Kart>
            <div className="at-stack">
              <span><strong>+%{numVat} KDV Ekle:</strong> {vatAdded.toFixed(2)} TL (KDV: {(vatAdded - numAmt).toFixed(2)} TL)</span>
              <span><strong>KDV Dahil Tutardan Matrah:</strong> {vatBase.toFixed(2)} TL (KDV: {(numAmt - vatBase).toFixed(2)} TL)</span>
            </div>
          </Kart>
          <AyarBolumu baslik="Türkiye IBAN Doğrulama">
            <AyarSatiri etiket="IBAN">
              <div className="at-actions">
                <input type="text" className="at-text-input" value={iban} onChange={(e) => setIban(e.target.value)} placeholder="TR00 0000..." />
                <Dugme gorunum="birincil" onClick={() => setIbanMsg(validateTrIban(iban))}>Kontrol Et</Dugme>
              </div>
            </AyarSatiri>
          </AyarBolumu>
          {ibanMsg && <Kart><span>{ibanMsg}</span></Kart>}
        </>
      )}

      {tool === "timer" && (
        <Kart>
          <div className="at-stack">
            <div className="at-timer-display">{mm}:{ss}</div>
            <div className="at-chips">
              <Dugme gorunum="birincil" simge={running ? Square : Play} onClick={() => setRunning((r) => !r)}>{running ? "Duraklat" : "Başlat"}</Dugme>
              <Dugme gorunum="ikincil" simge={RotateCcw} onClick={() => { setRunning(false); setSecondsLeft(25 * 60); }}>25 dk (Odak)</Dugme>
              <Dugme gorunum="ikincil" onClick={() => { setRunning(false); setSecondsLeft(5 * 60); }}>5 dk (Mola)</Dugme>
            </div>
          </div>
        </Kart>
      )}
    </div>
  );
};
