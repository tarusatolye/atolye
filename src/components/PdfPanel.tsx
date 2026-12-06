import React, { useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { FileText, Merge, Scissors, Trash2, Upload } from "lucide-react";
import { AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Secim, SimgeDugmesi } from "./ayarlar";

type PdfMode = "merge" | "split" | "images";

const MODES = [
  { value: "merge", label: "PDF Birleştir" },
  { value: "split", label: "Sayfa Ayır / Böl" },
  { value: "images", label: "Görsellerden PDF Yap" },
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
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PdfPanel: React.FC = () => {
  const [mode, setMode] = useState<PdfMode>("merge");
  const [files, setFiles] = useState<File[]>([]);
  const [ranges, setRanges] = useState("1-3");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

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
        const out = await merged.save();
        downloadBytes(out, "atolye-birlesik.pdf");
        setInfo(`${files.length} PDF birleştirildi (${merged.getPageCount()} sayfa).`);
      } else if (mode === "split") {
        const src = await PDFDocument.load(await files[0].arrayBuffer());
        const idx = parseRanges(ranges, src.getPageCount());
        if (!idx.length) throw new Error(`Geçerli sayfa aralığı girin (1-${src.getPageCount()}).`);
        const outDoc = await PDFDocument.create();
        const copied = await outDoc.copyPages(src, idx);
        copied.forEach((p) => outDoc.addPage(p));
        const out = await outDoc.save();
        downloadBytes(out, `atolye-sayfalar.pdf`);
        setInfo(`${idx.length} sayfa ayıklandı (Toplam kaynak: ${src.getPageCount()} sayfa).`);
      } else {
        const doc = await PDFDocument.create();
        for (const f of files) {
          const buf = await f.arrayBuffer();
          const img = f.type === "image/png" ? await doc.embedPng(buf) : await doc.embedJpg(buf);
          const page = doc.addPage([img.width, img.height]);
          page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
        }
        const out = await doc.save();
        downloadBytes(out, "atolye-gorseller.pdf");
        setInfo(`${files.length} görselden PDF oluşturuldu.`);
      }
    } catch (e) {
      setInfo(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="at-stack">
      <AyarBolumu baslik="PDF Araçları" aciklama="PDF dosyalarınız cihazınızdan dışarı çıkmadan yerel olarak işlenir.">
        <AyarSatiri etiket="İşlem Türü">
          <Secim
            deger={mode}
            secenekler={MODES}
            onDegis={(v) => {
              setMode(v as PdfMode);
              setFiles([]);
              setInfo(null);
            }}
            etiket="İşlem Türü"
          />
        </AyarSatiri>
        {mode === "split" && (
          <AyarSatiri etiket="Sayfa Aralığı" aciklama="Örnek: 1-3, 5, 8">
            <input
              type="text"
              className="at-text-input"
              value={ranges}
              onChange={(e) => setRanges(e.target.value)}
            />
          </AyarSatiri>
        )}
        <div className="at-toolbar">
          <input
            ref={fileRef}
            type="file"
            className="at-hidden"
            multiple={mode !== "split"}
            accept={mode === "images" ? "image/png,image/jpeg" : "application/pdf"}
            onChange={(e) => {
              const list = Array.from(e.target.files ?? []);
              if (list.length) setFiles((prev) => (mode === "split" ? [list[0]] : [...prev, ...list]));
              e.target.value = "";
            }}
          />
          <Dugme gorunum="ikincil" simge={Upload} onClick={() => fileRef.current?.click()}>
            {mode === "images" ? "PNG/JPG Ekle" : "PDF Seç"}
          </Dugme>
          {files.length > 0 && (
            <Dugme
              gorunum="birincil"
              simge={mode === "split" ? Scissors : Merge}
              disabled={busy}
              onClick={() => void run()}
            >
              {busy ? "İşleniyor…" : mode === "merge" ? "Birleştir ve İndir" : mode === "split" ? "Ayır ve İndir" : "PDF Oluştur"}
            </Dugme>
          )}
        </div>
      </AyarBolumu>

      {files.length === 0 ? (
        <Kart>
          <BosDurum
            simge={FileText}
            baslik="Dosya Bekleniyor"
            aciklama={
              mode === "images"
                ? "Tek PDF'e dönüştürmek için PNG veya JPEG dosyaları ekleyin."
                : "Birleştirmek veya sayfalarını ayırmak için PDF dosyası seçin."
            }
            eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Dosya Seç</Dugme>}
          />
        </Kart>
      ) : (
        <Kart>
          <div className="at-file-list">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="at-file-row">
                <span>{idx + 1}. {f.name} ({Math.round(f.size / 1024)} KB)</span>
                <SimgeDugmesi
                  simge={Trash2}
                  etiket="Listeden çıkar"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                />
              </div>
            ))}
          </div>
        </Kart>
      )}

      {info && <Kart><span>{info}</span></Kart>}
    </div>
  );
};
