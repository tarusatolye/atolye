import React, { useEffect, useRef, useState } from "react";
import {
  AppWindow,
  Copy,
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  Grid,
  Image as ImageIcon,
  Layers,
  Palette,
  PenTool,
  RotateCw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Stamp,
  Type,
  Upload,
} from "lucide-react";
import { buildIcoFromCanvas, canvasToAscii, extractPalette } from "../utils/imageTools";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { Anahtar, AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Kaydirici, Secim } from "./ayarlar";

type ImgTool = "convert" | "crop" | "filter" | "redact" | "signature" | "watermark" | "studio" | "stitch" | "palette" | "favicon";
type ImgFormat = "image/png" | "image/jpeg" | "image/webp";

const IMG_TOOLS: Array<AracTanimi<ImgTool>> = [
  { id: "convert", baslik: "Dönüştür & Boyut", aciklama: "WebP/PNG/JPEG dönüşümü, sıkıştırma ve EXIF temizliği.", ikon: Sliders },
  { id: "crop", baslik: "Kırp & Döndür", aciklama: "Oran kilidiyle kırpma, 90° döndürme ve yuvarlak köşe.", ikon: Crop },
  { id: "filter", baslik: "Renk & Filtreler", aciklama: "Parlaklık, kontrast, bulanıklık ve film efektleri.", ikon: Sparkles },
  { id: "redact", baslik: "Bölge Sansürle", aciklama: "Hassas alanları pikselleştirerek gizle.", ikon: ShieldAlert },
  { id: "signature", baslik: "Şeffaf İmza Çıkar", aciklama: "Kağıttaki imzayı saydam arka planlı PNG yap.", ikon: PenTool },
  { id: "watermark", baslik: "Filigran & Metin", aciklama: "Köşeye veya tüm görsele çapraz filigran bas.", ikon: Stamp },
  { id: "studio", baslik: "Ekran Çerçevesi", aciklama: "Ekran görüntülerine arka plan ve pencere çerçevesi ekle.", ikon: AppWindow },
  { id: "stitch", baslik: "Birleştir & Böl", aciklama: "Görselleri birleştir veya 2×2 / 3×3 dilimlere böl.", ikon: Layers },
  { id: "palette", baslik: "Renk Paleti & ASCII", aciklama: "Baskın HEX renklerini çıkar ve ASCII sanatı üret.", ikon: Palette },
  { id: "favicon", baslik: "Favicon & .ICO", aciklama: "Çoklu boyutlu .ico ve uygulama ikon seti üret.", ikon: Grid },
];

const FORMAT_OPT = [
  { value: "image/webp", label: "WebP (En Küçük Boyut)" },
  { value: "image/png", label: "PNG (Kayıpsız)" },
  { value: "image/jpeg", label: "JPEG (Fotoğraf)" },
];

const CROP_RATIOS = [
  { value: "free", label: "Orijinal (Tam)" },
  { value: "1:1", label: "Kare (1:1)" },
  { value: "4:5", label: "Dikey (4:5)" },
  { value: "16:9", label: "Geniş (16:9)" },
  { value: "9:16", label: "Hikaye (9:16)" },
];

const FILTER_PRESETS = [
  { value: "none", label: "Normal" },
  { value: "noir", label: "Noir (Siyah-Beyaz Kontrast)" },
  { value: "warm", label: "Sıcak Film" },
  { value: "sepia", label: "Sepya (Vintage)" },
  { value: "invert", label: "Negatif (Ters Çevir)" },
];

function fmtBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(2)} MB`;
}

interface Props {
  initialFile?: File | null;
}

export const GorselPanel: React.FC<Props> = ({ initialFile }) => {
  const [tool, setTool] = useState<ImgTool | null>(null);
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState("gorsel");
  const [origSize, setOrigSize] = useState(0);
  const [origW, setOrigW] = useState(0);
  const [origH, setOrigH] = useState(0);

  // Convert & resize
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [keepAspect, setKeepAspect] = useState(true);
  const [format, setFormat] = useState<ImgFormat>("image/webp");
  const [quality, setQuality] = useState(85);

  // Crop, rotate, flip, rounded corners
  const [cropRatio, setCropRatio] = useState("free");
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [cornerRadius, setCornerRadius] = useState(0);

  // Filters
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [blurPx, setBlurPx] = useState(0);
  const [preset, setPreset] = useState("none");

  // Watermark
  const [wmText, setWmText] = useState("tarus Atölye");
  const [wmOpacity, setWmOpacity] = useState(40);
  const [wmTiled, setWmTiled] = useState(false);

  // Screenshot studio
  const [framePad, setFramePad] = useState(48);
  const [frameTitleBar, setFrameTitleBar] = useState(true);

  // Stitch & Split
  const [extraImages, setExtraImages] = useState<HTMLImageElement[]>([]);
  const [stitchVertical, setStitchVertical] = useState(false);

  // Redact (pixelate region)
  const [redX, setRedX] = useState(25);
  const [redY, setRedY] = useState(25);
  const [redW, setRedW] = useState(40);
  const [redH, setRedH] = useState(20);

  // Palette & ASCII
  const [palette, setPalette] = useState<string[]>([]);
  const [asciiArt, setAsciiArt] = useState("");

  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outUrl, setOutUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const lastCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const extraRef = useRef<HTMLInputElement>(null);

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
    if (initialFile) {
      setTool((t) => t ?? "convert");
      loadFile(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    if (!srcUrl || !width || !height) return;
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;

      // 1. Compute crop box on source image
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (cropRatio !== "free") {
        const [rw, rh] = cropRatio.split(":").map(Number);
        const target = rw / rh;
        const cur = sw / sh;
        if (cur > target) {
          sw = Math.round(sh * target);
          sx = Math.round((img.naturalWidth - sw) / 2);
        } else {
          sh = Math.round(sw / target);
          sy = Math.round((img.naturalHeight - sh) / 2);
        }
      }

      const rotated90 = rotateDeg % 180 !== 0;
      const baseW = rotated90 ? height : width;
      const baseH = rotated90 ? width : height;

      const pad = tool === "studio" ? framePad : 0;
      const bar = tool === "studio" && frameTitleBar ? 32 : 0;

      // Stitch mode canvas dimensions
      let finalW = baseW + pad * 2;
      let finalH = baseH + pad * 2 + bar;
      if (tool === "stitch" && extraImages.length > 0) {
        const all = [img, ...extraImages];
        if (stitchVertical) {
          finalW = Math.max(...all.map((i) => i.naturalWidth));
          finalH = all.reduce((a, i) => a + i.naturalHeight, 0);
        } else {
          finalW = all.reduce((a, i) => a + i.naturalWidth, 0);
          finalH = Math.max(...all.map((i) => i.naturalHeight));
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(16, finalW);
      canvas.height = Math.max(16, finalH);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cs = getComputedStyle(document.documentElement);
      const accent = cs.getPropertyValue("--accent").trim() || "Highlight";
      const cardCol = cs.getPropertyValue("--card").trim() || "Canvas";
      const bdrCol = cs.getPropertyValue("--bdr-1").trim() || "GrayText";
      const textCol = cs.getPropertyValue("--text").trim() || "CanvasText";
      const dangerCol = cs.getPropertyValue("--danger").trim() || "Mark";
      const mutedCol = cs.getPropertyValue("--muted").trim() || "GrayText";

      if (tool === "studio") {
        const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        grad.addColorStop(0, accent);
        grad.addColorStop(1, cardCol);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.shadowColor = bdrCol;
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = cardCol;
        ctx.beginPath();
        ctx.roundRect(pad, pad, baseW, baseH + bar, 12);
        ctx.fill();
        ctx.shadowColor = "transparent";
        if (frameTitleBar) {
          [dangerCol, accent, mutedCol].forEach((c, idx) => {
            ctx.fillStyle = c;
            ctx.beginPath();
            ctx.arc(pad + 18 + idx * 18, pad + 16, 5.5, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      // Filter string
      const presetFilter =
        preset === "noir"
          ? "grayscale(100%) contrast(135%)"
          : preset === "warm"
            ? "sepia(28%) saturate(125%)"
            : preset === "sepia"
              ? "sepia(90%)"
              : preset === "invert"
                ? "invert(100%)"
                : "";
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) blur(${blurPx}px) ${presetFilter}`.trim();

      if (tool === "stitch" && extraImages.length > 0) {
        let offset = 0;
        for (const item of [img, ...extraImages]) {
          if (stitchVertical) {
            ctx.drawImage(item, 0, offset);
            offset += item.naturalHeight;
          } else {
            ctx.drawImage(item, offset, 0);
            offset += item.naturalWidth;
          }
        }
      } else {
        ctx.save();
        if (cornerRadius > 0) {
          ctx.beginPath();
          ctx.roundRect(pad, pad + bar, baseW, baseH, cornerRadius);
          ctx.clip();
        }
        ctx.translate(pad + baseW / 2, pad + bar + baseH / 2);
        ctx.rotate((rotateDeg * Math.PI) / 180);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, sx, sy, sw, sh, -width / 2, -height / 2, width, height);
        ctx.restore();
      }

      ctx.filter = "none";

      // Pixelate redact region
      if (tool === "redact") {
        const rx = Math.round((canvas.width * redX) / 100);
        const ry = Math.round((canvas.height * redY) / 100);
        const rw = Math.max(8, Math.round((canvas.width * redW) / 100));
        const rh = Math.max(8, Math.round((canvas.height * redH) / 100));
        const block = Math.max(8, Math.round(Math.min(rw, rh) / 6));
        const tiny = document.createElement("canvas");
        tiny.width = Math.max(1, Math.floor(rw / block));
        tiny.height = Math.max(1, Math.floor(rh / block));
        tiny.getContext("2d")?.drawImage(canvas, rx, ry, rw, rh, 0, 0, tiny.width, tiny.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tiny, 0, 0, tiny.width, tiny.height, rx, ry, rw, rh);
        ctx.imageSmoothingEnabled = true;
      }

      // Transparent signature extractor (remove light paper background)
      if (tool === "signature") {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
          if (lum > 195) d[i + 3] = 0;
        }
        ctx.putImageData(imgData, 0, 0);
      }

      // Watermark overlay
      if (tool === "watermark" && wmText.trim()) {
        ctx.save();
        ctx.globalAlpha = wmOpacity / 100;
        ctx.fillStyle = textCol;
        const fontSize = Math.max(18, Math.round(canvas.width / 22));
        ctx.font = `600 ${fontSize}px sans-serif`;
        if (wmTiled) {
          ctx.rotate(-Math.PI / 6);
          for (let y = -canvas.height; y < canvas.height * 2; y += fontSize * 4) {
            for (let x = -canvas.width; x < canvas.width * 2; x += fontSize * 10) {
              ctx.fillText(wmText, x, y);
            }
          }
        } else {
          ctx.textAlign = "right";
          ctx.fillText(wmText, canvas.width - 24, canvas.height - 24);
        }
        ctx.restore();
      }

      lastCanvasRef.current = canvas;
      if (tool === "palette") {
        setPalette(extractPalette(canvas, 6));
        setAsciiArt(canvasToAscii(canvas, 68));
      }

      const outFmt = cornerRadius > 0 || tool === "signature" ? "image/png" : format;
      canvas.toBlob(
        (blob) => {
          if (cancelled || !blob) return;
          setOutBlob(blob);
          setOutUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        },
        outFmt,
        quality / 100
      );
    };
    img.src = srcUrl;
    return () => {
      cancelled = true;
    };
  }, [
    srcUrl, tool, width, height, format, quality, cropRatio, rotateDeg, flipH, flipV,
    cornerRadius, brightness, contrast, saturate, blurPx, preset, wmText, wmOpacity,
    wmTiled, framePad, frameTitleBar, extraImages, stitchVertical, redX, redY, redW, redH,
  ]);

  const ext = cornerRadius > 0 || tool === "signature" || format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";

  const downloadBlob = (blob: Blob, name: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const splitGrid = async (grid: number) => {
    const c = lastCanvasRef.current;
    if (!c) return;
    const tileW = Math.floor(c.width / grid);
    const tileH = Math.floor(c.height / grid);
    let count = 0;
    for (let r = 0; r < grid; r++) {
      for (let col = 0; col < grid; col++) {
        const tile = document.createElement("canvas");
        tile.width = tileW;
        tile.height = tileH;
        tile.getContext("2d")?.drawImage(c, col * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
        const blob = await new Promise<Blob | null>((res) => tile.toBlob(res, "image/png"));
        if (blob) {
          count++;
          downloadBlob(blob, `${fileName}-${r + 1}x${col + 1}.png`);
        }
      }
    }
    setStatus(`${count} parça PNG olarak indirildi.`);
  };

  const exportIco = async () => {
    const c = lastCanvasRef.current;
    if (!c) return;
    const ico = await buildIcoFromCanvas(c);
    downloadBlob(ico, `${fileName}.ico`);
    setStatus("Çoklu boyutlu (16/32/48/256) .ico dosyası indirildi.");
  };

  const exportIconPng = async (sz: number) => {
    const c = lastCanvasRef.current;
    if (!c) return;
    const t = document.createElement("canvas");
    t.width = sz;
    t.height = sz;
    t.getContext("2d")?.drawImage(c, 0, 0, sz, sz);
    const blob = await new Promise<Blob | null>((res) => t.toBlob(res, "image/png"));
    if (blob) downloadBlob(blob, `${fileName}-${sz}x${sz}.png`);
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

  const activeMeta = IMG_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Görsel Stüdyosu"
        aciklama="Kullanmak istediğin görsel aracını seç; tüm düzenlemeler cihazında yerel yapılır."
        araclar={IMG_TOOLS}
        onSec={(id) => { setStatus(null); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Görsel Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setTool(null); setStatus(null); }}
      />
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
      {outBlob && (
        <AyarBolumu>
          <div className="at-toolbar">
            <Dugme gorunum="ikincil" simge={Upload} onClick={() => fileRef.current?.click()}>
              Görsel Değiştir
            </Dugme>
            <div className="at-actions">
              <Dugme gorunum="ikincil" simge={Copy} onClick={() => void copyImage()}>
                Panoya Kopyala
              </Dugme>
              <Dugme gorunum="birincil" simge={Download} onClick={() => outUrl && downloadBlob(outBlob, `${fileName}-atolye.${ext}`)}>
                İndir (.{ext})
              </Dugme>
            </div>
          </div>
        </AyarBolumu>
      )}

      {!srcUrl ? (
        <Kart>
          <BosDurum
            simge={ImageIcon}
            baslik="Henüz Görsel Seçilmedi"
            aciklama="PNG, JPEG, WebP veya SVG seçin; dönüştürün, kırpın, filtreleyin, filigran/çerçeve ekleyin, palet veya .ico üretin."
            eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Görsel Seç</Dugme>}
          />
        </Kart>
      ) : (
        <>
          {tool === "convert" && (
            <AyarBolumu>
              <AyarSatiri etiket="Çıktı Formatı">
                <Secim deger={format} secenekler={FORMAT_OPT} onDegis={(v) => setFormat(v as ImgFormat)} etiket="Format" />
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
                  <Dugme
                    gorunum="ikincil"
                    onClick={() => {
                      const maxW = Math.min(1920, origW);
                      setWidth(maxW);
                      setHeight(Math.round((maxW * origH) / origW));
                      setFormat("image/webp");
                      setQuality(82);
                    }}
                  >
                    Web Optimize
                  </Dugme>
                </div>
              </AyarSatiri>
              <AyarSatiri etiket="En-Boy Oranını Koru">
                <Anahtar acik={keepAspect} onDegis={setKeepAspect} etiket="Oran kilidi" />
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "crop" && (
            <AyarBolumu>
              <AyarSatiri etiket="Kırpma Oranı">
                <Secim deger={cropRatio} secenekler={CROP_RATIOS} onDegis={setCropRatio} etiket="Kırpma" />
              </AyarSatiri>
              <AyarSatiri etiket="Döndür & Çevir">
                <div className="at-actions">
                  <Dugme gorunum="ikincil" simge={RotateCw} onClick={() => setRotateDeg((d) => (d + 90) % 360)}>
                    90° Döndür ({rotateDeg}°)
                  </Dugme>
                  <Dugme gorunum={flipH ? "birincil" : "ikincil"} simge={FlipHorizontal} onClick={() => setFlipH((v) => !v)}>
                    Yatay
                  </Dugme>
                  <Dugme gorunum={flipV ? "birincil" : "ikincil"} simge={FlipVertical} onClick={() => setFlipV((v) => !v)}>
                    Dikey
                  </Dugme>
                </div>
              </AyarSatiri>
              <AyarSatiri etiket={`Yuvarlak Köşe (${cornerRadius} px)`}>
                <Kaydirici min={0} max={120} adim={4} deger={cornerRadius} onDegis={setCornerRadius} etiket="Köşe yarıçapı" />
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "filter" && (
            <AyarBolumu>
              <AyarSatiri etiket="Hazır Efekt">
                <Secim deger={preset} secenekler={FILTER_PRESETS} onDegis={setPreset} etiket="Efekt" />
              </AyarSatiri>
              <AyarSatiri etiket={`Parlaklık (%${brightness})`}>
                <Kaydirici min={40} max={180} adim={5} deger={brightness} onDegis={setBrightness} etiket="Parlaklık" />
              </AyarSatiri>
              <AyarSatiri etiket={`Kontrast (%${contrast})`}>
                <Kaydirici min={40} max={180} adim={5} deger={contrast} onDegis={setContrast} etiket="Kontrast" />
              </AyarSatiri>
              <AyarSatiri etiket={`Doygunluk (%${saturate})`}>
                <Kaydirici min={0} max={200} adim={5} deger={saturate} onDegis={setSaturate} etiket="Doygunluk" />
              </AyarSatiri>
              <AyarSatiri etiket={`Bulanıklık (${blurPx} px)`}>
                <Kaydirici min={0} max={20} adim={1} deger={blurPx} onDegis={setBlurPx} etiket="Bulanıklık" />
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "redact" && (
            <AyarBolumu>
              <AyarSatiri etiket={`Yatay Konum (%${redX})`}><Kaydirici min={0} max={90} adim={2} deger={redX} onDegis={setRedX} etiket="X" /></AyarSatiri>
              <AyarSatiri etiket={`Dikey Konum (%${redY})`}><Kaydirici min={0} max={90} adim={2} deger={redY} onDegis={setRedY} etiket="Y" /></AyarSatiri>
              <AyarSatiri etiket={`Genişlik (%${redW})`}><Kaydirici min={5} max={100} adim={2} deger={redW} onDegis={setRedW} etiket="Genişlik" /></AyarSatiri>
              <AyarSatiri etiket={`Yükseklik (%${redH})`}><Kaydirici min={5} max={100} adim={2} deger={redH} onDegis={setRedH} etiket="Yükseklik" /></AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "watermark" && (
            <AyarBolumu>
              <AyarSatiri etiket="Filigran Metni">
                <input type="text" className="at-text-input" value={wmText} onChange={(e) => setWmText(e.target.value)} />
              </AyarSatiri>
              <AyarSatiri etiket={`Opaklık (%${wmOpacity})`}>
                <Kaydirici min={10} max={100} adim={5} deger={wmOpacity} onDegis={setWmOpacity} etiket="Opaklık" />
              </AyarSatiri>
              <AyarSatiri etiket="Tüm Görsele Çapraz Döşe">
                <Anahtar acik={wmTiled} onDegis={setWmTiled} etiket="Döşe" />
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "studio" && (
            <AyarBolumu>
              <AyarSatiri etiket={`Çerçeve Boşluğu (${framePad} px)`}>
                <Kaydirici min={16} max={96} adim={8} deger={framePad} onDegis={setFramePad} etiket="Dolgu" />
              </AyarSatiri>
              <AyarSatiri etiket="Pencere Başlık Çubuğu">
                <Anahtar acik={frameTitleBar} onDegis={setFrameTitleBar} etiket="Başlık çubuğu" />
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "stitch" && (
            <AyarBolumu>
              <AyarSatiri etiket="Yan Görseller Ekle (Birleştirme)">
                <div className="at-actions">
                  <input
                    ref={extraRef}
                    type="file"
                    className="at-hidden"
                    multiple
                    accept="image/*"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      files.forEach((f) => {
                        const im = new Image();
                        im.onload = () => setExtraImages((prev) => [...prev, im]);
                        im.src = URL.createObjectURL(f);
                      });
                      e.target.value = "";
                    }}
                  />
                  <Dugme gorunum="ikincil" simge={Upload} onClick={() => extraRef.current?.click()}>
                    Görsel Ekle ({extraImages.length})
                  </Dugme>
                  {extraImages.length > 0 && (
                    <Dugme gorunum="ikincil" onClick={() => setExtraImages([])}>Temizle</Dugme>
                  )}
                </div>
              </AyarSatiri>
              <AyarSatiri etiket="Dikey (Alt Alta) Birleştir">
                <Anahtar acik={stitchVertical} onDegis={setStitchVertical} etiket="Dikey" />
              </AyarSatiri>
              <AyarSatiri etiket="Izgara Dilimleyici (Grid Split)">
                <div className="at-actions">
                  <Dugme gorunum="ikincil" onClick={() => void splitGrid(2)}>2×2 Böl (4 PNG)</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => void splitGrid(3)}>3×3 Böl (9 PNG)</Dugme>
                </div>
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "favicon" && (
            <AyarBolumu>
              <AyarSatiri etiket="Tek Tıkla İkon & Favicon Üretimi">
                <div className="at-actions">
                  <Dugme gorunum="birincil" simge={Download} onClick={() => void exportIco()}>.ICO İndir (16–256)</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => void exportIconPng(32)}>32×32 PNG</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => void exportIconPng(180)}>180×180 Apple</Dugme>
                  <Dugme gorunum="ikincil" onClick={() => void exportIconPng(512)}>512×512 PWA</Dugme>
                </div>
              </AyarSatiri>
            </AyarBolumu>
          )}

          {tool === "palette" && (
            <Kart>
              <div className="at-stack">
                <div className="at-toolbar">
                  <strong>Baskın Renk Paleti</strong>
                  <Dugme gorunum="ikincil" simge={Type} onClick={() => void navigator.clipboard.writeText(asciiArt)}>
                    ASCII Sanatı Kopyala
                  </Dugme>
                </div>
                <div className="at-chips">
                  {palette.map((hex) => (
                    <Dugme key={hex} gorunum="ikincil" simge={Copy} onClick={() => void navigator.clipboard.writeText(hex)}>
                      {hex}
                    </Dugme>
                  ))}
                </div>
                {asciiArt && <pre className="at-msg-body at-mono">{asciiArt}</pre>}
              </div>
            </Kart>
          )}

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
