import React, { useRef, useState } from "react";
import { degrees, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { Eraser, FileImage, FileText, Merge, PenTool, RotateCw, Scissors, Stamp, Trash2, Upload } from "lucide-react";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Secim, SimgeDugmesi } from "./ayarlar";

type PdfMode = "merge" | "split" | "images" | "rotate" | "watermark" | "sign" | "clean";

const MODES: Array<AracTanimi<PdfMode>> = [
  { id: "merge", baslik: "PDF Birleştir", aciklama: "Birden fazla PDF dosyasını tek belgede sırayla birleştir.", ikon: Merge },
  { id: "split", baslik: "Böl / Sayfa Ayır", aciklama: "Seçtiğin sayfa aralıklarını yeni PDF olarak dışa aktar.", ikon: Scissors },
  { id: "images", baslik: "Görselden PDF", aciklama: "PNG ve JPEG görselleri tek PDF belgesine dönüştür.", ikon: FileImage },
  { id: "rotate", baslik: "Sayfa Döndür", aciklama: "Tüm sayfaları 90°, 180° veya 270° döndür.", ikon: RotateCw },
  { id: "watermark", baslik: "Filigran Ekle", aciklama: "Sayfalara çapraz metin filigranı yerleştir.", ikon: Stamp },
  { id: "sign", baslik: "İmza Ekle", aciklama: "İmzanı çizip belgenin son sayfasına yerleştir.", ikon: PenTool },
  { id: "clean", baslik: "Sayfa Sil & Temizle", aciklama: "İstemediğin sayfaları ve PDF meta verilerini sil.", ikon: Eraser },
];

const ROTATE_OPTS = [
  { value: "90", label: "90° Saat Yönü" },
  { value: "180", label: "180° Baş Aşağı" },
  { value: "270", label: "270° (90° Sola)" },
];

function parseRanges(expr: string, maxPage: number): number[] {
  const out = new Set<number>();
  for (const part of expr.split(",")) {
    const t = part.trim();
    if (!t) continue;
    if (t.includes("-")) {
      const [a, b] = t.split("-").map((x) => parseInt(x.trim(), 10));
      if (!Number.isNaN(a) && !Number.isNaN(b)) {
        for (let i = Math.max(1, a); i <= Math.min(maxPage, b); i++) out.add(i - 1);
      }
    } else {
      const n = parseInt(t, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= maxPage) out.add(n - 1);
    }
  }
  return Array.from(out).sort((a, b) => a - b);
}

function downloadBytes(bytes: Uint8Array, name: string) {
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface Props {
  initialFile?: File | null;
}

export const PdfPanel: React.FC<Props> = ({ initialFile }) => {
  const [mode, setMode] = useState<PdfMode | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [ranges, setRanges] = useState("1-3");
  const [rotDeg, setRotDeg] = useState("90");
  const [wmText, setWmText] = useState("GIZLI / TASLAK");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  React.useEffect(() => {
    if (initialFile) {
      setMode((m) => m ?? "merge");
      setFiles([initialFile]);
    }
  }, [initialFile]);

  const clearSig = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
  };

  const onSigDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    const cs = getComputedStyle(document.documentElement);
    ctx.strokeStyle = cs.getPropertyValue("--text").trim() || "black";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo((e.clientX - rect.left) * (c.width / rect.width), (e.clientY - rect.top) * (c.height / rect.height));
    drawingRef.current = true;
  };

  const onSigMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !sigCanvasRef.current) return;
    const c = sigCanvasRef.current;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const rect = c.getBoundingClientRect();
    ctx.lineTo((e.clientX - rect.left) * (c.width / rect.width), (e.clientY - rect.top) * (c.height / rect.height));
    ctx.stroke();
  };

  const run = async () => {
    if (!files.length) return;
    setBusy(true);
    setInfo(null);
    try {
      if (mode === "merge") {
        const merged = await PDFDocument.create();
        for (const f of files) {
          const doc = await PDFDocument.load(await f.arrayBuffer());
          const pages = await merged.copyPages(doc, doc.getPageIndices());
          pages.forEach((p) => merged.addPage(p));
        }
        downloadBytes(await merged.save(), "atolye-birlesik.pdf");
        setInfo(`${files.length} PDF birleştirildi (${merged.getPageCount()} sayfa).`);
      } else if (mode === "split") {
        const src = await PDFDocument.load(await files[0].arrayBuffer());
        const idx = parseRanges(ranges, src.getPageCount());
        if (!idx.length) throw new Error(`Geçerli sayfa aralığı girin (1-${src.getPageCount()}).`);
        const outDoc = await PDFDocument.create();
        (await outDoc.copyPages(src, idx)).forEach((p) => outDoc.addPage(p));
        downloadBytes(await outDoc.save(), "atolye-sayfalar.pdf");
        setInfo(`${idx.length} sayfa ayıklandı.`);
      } else if (mode === "images") {
        const doc = await PDFDocument.create();
        for (const f of files) {
          const buf = await f.arrayBuffer();
          const img = f.type === "image/png" ? await doc.embedPng(buf) : await doc.embedJpg(buf);
          const page = doc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        downloadBytes(await doc.save(), "atolye-gorseller.pdf");
        setInfo(`${files.length} görselden PDF oluşturuldu.`);
      } else if (mode === "rotate") {
        const doc = await PDFDocument.load(await files[0].arrayBuffer());
        const deg = Number(rotDeg) || 90;
        doc.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + deg) % 360)));
        downloadBytes(await doc.save(), "atolye-dondurulmus.pdf");
        setInfo(`Tüm sayfalar ${deg}° döndürüldü.`);
      } else if (mode === "watermark") {
        const doc = await PDFDocument.load(await files[0].arrayBuffer());
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        doc.getPages().forEach((p) => {
          const { width, height } = p.getSize();
          p.drawText(wmText || "TARUS", {
            x: width * 0.2,
            y: height * 0.45,
            size: 38,
            font,
            color: rgb(0.6, 0.2, 0.2),
            opacity: 0.28,
            rotate: degrees(30),
          });
        });
        downloadBytes(await doc.save(), "atolye-filigranli.pdf");
        setInfo("Filigran tüm sayfalara eklendi.");
      } else if (mode === "sign") {
        const c = sigCanvasRef.current;
        if (!c) throw new Error("İmza alanı bulunamadı.");
        const sigBlob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
        if (!sigBlob) throw new Error("İmza üretilemedi.");
        const doc = await PDFDocument.load(await files[0].arrayBuffer());
        const sigImg = await doc.embedPng(await sigBlob.arrayBuffer());
        const pages = doc.getPages();
        const last = pages[pages.length - 1];
        const { width } = last.getSize();
        last.drawImage(sigImg, { x: width - 200, y: 40, width: 160, height: 64 });
        downloadBytes(await doc.save(), "atolye-imzali.pdf");
        setInfo("İmza son sayfanın sağ alt köşesine eklendi.");
      } else if (mode === "clean") {
        const src = await PDFDocument.load(await files[0].arrayBuffer());
        const total = src.getPageCount();
        const delSet = new Set(parseRanges(ranges, total));
        const keep = Array.from({ length: total }, (_, i) => i).filter((i) => !delSet.has(i));
        if (!keep.length) throw new Error("Tüm sayfalar silinemez.");
        const outDoc = await PDFDocument.create();
        (await outDoc.copyPages(src, keep)).forEach((p) => outDoc.addPage(p));
        outDoc.setTitle("");
        outDoc.setAuthor("");
        outDoc.setSubject("");
        outDoc.setCreator("tarus Atölye");
        downloadBytes(await outDoc.save(), "atolye-temiz.pdf");
        setInfo(`${delSet.size} sayfa silindi, meta veriler temizlendi (${keep.length} sayfa kaldı).`);
      }
    } catch (e) {
      setInfo(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  const activeMeta = MODES.find((m) => m.id === mode);

  if (!mode || !activeMeta) {
    return (
      <AracKatalogu
        baslik="PDF Stüdyosu"
        aciklama="Yapmak istediğin PDF işlemini seç; tüm işlemler cihazında yerel çalışır."
        araclar={MODES}
        onSec={(id) => { setMode(id); setFiles([]); setInfo(null); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm PDF Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setMode(null); setFiles([]); setInfo(null); }}
      />
      <AyarBolumu>
        {(mode === "split" || mode === "clean") && (
          <AyarSatiri etiket={mode === "clean" ? "Silinecek Sayfalar (opsiyonel)" : "Sayfa Aralığı"} aciklama="Örnek: 1-3, 5, 8">
            <input type="text" className="at-text-input" value={ranges} onChange={(e) => setRanges(e.target.value)} />
          </AyarSatiri>
        )}
        {mode === "rotate" && (
          <AyarSatiri etiket="Döndürme Açısı"><Secim deger={rotDeg} secenekler={ROTATE_OPTS} onDegis={setRotDeg} etiket="Açı" /></AyarSatiri>
        )}
        {mode === "watermark" && (
          <AyarSatiri etiket="Filigran Metni (ASCII)"><input type="text" className="at-text-input" value={wmText} onChange={(e) => setWmText(e.target.value)} /></AyarSatiri>
        )}
        <input ref={fileRef} type="file" className="at-hidden" multiple={mode === "merge" || mode === "images"} accept={mode === "images" ? "image/png,image/jpeg" : "application/pdf"} onChange={(e) => { const list = Array.from(e.target.files ?? []); if (list.length) setFiles((prev) => (mode === "merge" || mode === "images" ? [...prev, ...list] : [list[0]])); e.target.value = ""; }} />
        {files.length > 0 && (
          <div className="at-toolbar">
            <Dugme gorunum="ikincil" simge={Upload} onClick={() => fileRef.current?.click()}>{mode === "images" ? "PNG/JPG Ekle" : "PDF Değiştir"}</Dugme>
            <Dugme gorunum="birincil" simge={activeMeta.ikon} disabled={busy} onClick={() => void run()}>
              {busy ? "İşleniyor…" : "Uygula ve İndir"}
            </Dugme>
          </div>
        )}
      </AyarBolumu>

      {mode === "sign" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              <strong>İmzanızı Çizin</strong>
              <Dugme gorunum="ikincil" onClick={clearSig}>Temizle</Dugme>
            </div>
            <canvas
              ref={sigCanvasRef}
              width={480}
              height={160}
              className="at-sig-canvas"
              onPointerDown={onSigDown}
              onPointerMove={onSigMove}
              onPointerUp={() => { drawingRef.current = false; }}
              onPointerLeave={() => { drawingRef.current = false; }}
            />
          </div>
        </Kart>
      )}

      {files.length === 0 ? (
        <Kart><BosDurum simge={FileText} baslik="Dosya Bekleniyor" aciklama="İşlem yapmak için PDF veya görsel seçin." eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Dosya Seç</Dugme>} /></Kart>
      ) : (
        <Kart>
          <div className="at-file-list">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="at-file-row">
                <span>{idx + 1}. {f.name} ({Math.round(f.size / 1024)} KB)</span>
                <SimgeDugmesi simge={Trash2} etiket="Listeden çıkar" onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))} />
              </div>
            ))}
          </div>
        </Kart>
      )}

      {info && <Kart><span>{info}</span></Kart>}
    </div>
  );
};
