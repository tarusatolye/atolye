import React, { useEffect, useRef, useState } from "react";
import { Copy, Download, Image as ImageIcon, Upload } from "lucide-react";
import { Anahtar, AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Kaydirici, Secim } from "./ayarlar";

type ImgFormat = "image/png" | "image/jpeg" | "image/webp";

const FORMAT_OPT = [
  { value: "image/webp", label: "WebP (En Küçük Boyut)" },
  { value: "image/png", label: "PNG (Kayıpsız)" },
  { value: "image/jpeg", label: "JPEG (Fotoğraf)" },
];

function fmtBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

export const GorselPanel: React.FC = () => {
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("gorsel");
  const [origSize, setOrigSize] = useState(0);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [keepAspect, setKeepAspect] = useState(true);
  const [format, setFormat] = useState<ImgFormat>("image/webp");
  const [quality, setQuality] = useState(85);
  const [windowFrame, setWindowFrame] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFile = (file: File) => {
    setStatus(null);
    setFileName(file.name.replace(/\.[^.]+$/, "") || "gorsel");
    setOrigSize(file.size);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setOrigW(img.naturalWidth);
      setOrigH(img.naturalHeight);
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
      setSrcUrl(url);
    };
    img.src = url;
  };

  useEffect(() => {
    if (!srcUrl || !width || !height) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const pad = windowFrame ? 48 : 0;
      const bar = windowFrame ? 32 : 0;
      const canvas = document.createElement("canvas");
      canvas.width = width + pad * 2;
      canvas.height = height + pad * 2 + bar;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (windowFrame) {
        const cs = getComputedStyle(document.documentElement);
        const bgStart = cs.getPropertyValue("--accent").trim() || "Canvas";
        const bgCard = cs.getPropertyValue("--card").trim() || "Canvas";
        const shadowCol = cs.getPropertyValue("--bdr-1").trim() || "GrayText";
        const dotColors = [
          cs.getPropertyValue("--danger").trim() || "Mark",
          cs.getPropertyValue("--accent").trim() || "Highlight",
          cs.getPropertyValue("--muted").trim() || "GrayText",
        ];

        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, bgStart);
        grad.addColorStop(1, bgCard);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.shadowColor = shadowCol;
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = bgCard;
        ctx.beginPath();
        ctx.roundRect(pad, pad, width, height + bar, 12);
        ctx.fill();
        ctx.shadowColor = "transparent";

        dotColors.forEach((c, idx) => {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.arc(pad + 18 + idx * 18, pad + 16, 5.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      ctx.drawImage(img, pad, pad + bar, width, height);
      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          setOutBlob(blob);
          setOutUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        },
        format,
        quality / 100
      );
    };
    img.src = srcUrl;
    return () => {
      cancelled = true;
    };
  }, [srcUrl, width, height, format, quality, windowFrame]);

  const ext = format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";

  const download = () => {
    if (!outUrl) return;
    const a = document.createElement("a");
    a.href = outUrl;
    a.download = `${fileName}-atolye.${ext}`;
    a.click();
  };

  const copyImage = async () => {
    if (!outBlob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ [outBlob.type]: outBlob })]);
      setStatus("Görsel panoya kopyalandı.");
    } catch {
      setStatus("Pano kopyalama için PNG formatını deneyin.");
    }
  };

  return (
    <div className="at-stack">
      <AyarBolumu
        baslik="Görsel Dönüştürücü & Sıkıştırıcı"
        aciklama="Tüm işlemler cihazınızda yerel Canvas üzerinde yapılır; EXIF meta verileri otomatik temizlenir."
      >
        <div className="at-toolbar">
          <input
            ref={fileRef}
            type="file"
            className="at-hidden"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = "";
            }}
          />
          <Dugme gorunum="birincil" simge={Upload} onClick={() => fileRef.current?.click()}>
            Görsel Seç
          </Dugme>
          {outBlob && (
            <div className="at-actions">
              <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyImage()}>
                Panoya Kopyala
              </Dugme>
              <Dugme gorunum="birincil" simge={Download} onClick={download}>
                İndir (.{ext})
              </Dugme>
            </div>
          )}
        </div>
      </AyarBolumu>

      {!srcUrl ? (
        <Kart>
          <BosDurum
            simge={ImageIcon}
            baslik="Henüz Görsel Seçilmedi"
            aciklama="PNG, JPEG, WebP veya ekran görüntüsü seçin; anında boyutlandırın, sıkıştırın, EXIF temizleyin veya pencere çerçevesi ekleyin."
            eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Görsel Seç</Dugme>}
          />
        </Kart>
      ) : (
        <>
          <AyarBolumu>
            <AyarSatiri etiket="Çıktı Formatı">
              <Secim
                deger={format}
                secenekler={FORMAT_OPT}
                onDegis={(v) => setFormat(v as ImgFormat)}
                etiket="Çıktı Formatı"
              />
            </AyarSatiri>
            {format !== "image/png" && (
              <AyarSatiri etiket={`Kalite (%${quality})`}>
                <Kaydirici min={10} max={100} adim={5} deger={quality} onDegis={setQuality} etiket="Kalite" />
              </AyarSatiri>
            )}
            <AyarSatiri etiket="Boyut (Genişlik × Yükseklik)" aciklama={`Orijinal: ${origW} × ${origH} px`}>
              <div className="at-dim-row">
                <input
                  type="number"
                  className="at-num-input"
                  value={width}
                  min={16}
                  onChange={(e) => {
                    const w = Math.max(16, Number(e.target.value) || 16);
                    setWidth(w);
                    if (keepAspect && origW) setHeight(Math.round((w * origH) / origW));
                  }}
                />
                <span>×</span>
                <input
                  type="number"
                  className="at-num-input"
                  value={height}
                  min={16}
                  onChange={(e) => {
                    const h = Math.max(16, Number(e.target.value) || 16);
                    setHeight(h);
                    if (keepAspect && origH) setWidth(Math.round((h * origW) / origH));
                  }}
                />
              </div>
            </AyarSatiri>
            <AyarSatiri etiket="En-Boy Oranını Koru">
              <Anahtar acik={keepAspect} onDegis={setKeepAspect} etiket="Oran kilidi" />
            </AyarSatiri>
            <AyarSatiri etiket="Pencere Çerçevesi Ekle" aciklama="Ekran görüntülerine şık arka plan ve pencere başlığı ekler">
              <Anahtar acik={windowFrame} onDegis={setWindowFrame} etiket="Pencere çerçevesi" />
            </AyarSatiri>
          </AyarBolumu>

          <Kart>
            <div className="at-preview-meta">
              <span>Orijinal: <strong>{fmtBytes(origSize)}</strong></span>
              {outBlob && (
                <span>
                  Yeni: <strong>{fmtBytes(outBlob.size)}</strong>{" "}
                  ({origSize ? `${Math.round((1 - outBlob.size / origSize) * 100)}% tasarruf` : ""})
                </span>
              )}
              {status && <span>{status}</span>}
            </div>
            {outUrl && <img src={outUrl} alt="" className="at-preview-img" />}
          </Kart>
        </>
      )}
    </div>
  );
};
