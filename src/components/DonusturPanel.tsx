import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { PDFDocument } from "pdf-lib";
import { ArrowLeftRight, Download, FileAudio, FileImage, Film, Upload } from "lucide-react";
import { isTauriRuntime } from "../api/tauri";
import { buildIcoFromCanvas } from "../utils/imageTools";
import { encodeWav } from "../utils/wav";
import { AyarBolumu, BosDurum, Dugme, Kart } from "./ayarlar";

interface Props {
  initialFile?: File | null;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const DonusturPanel: React.FC<Props> = ({ initialFile }) => {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hasFfmpeg, setHasFfmpeg] = useState(false);
  const [nativePath, setNativePath] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickNativeFile = async () => {
    const selected = await openDialog({ multiple: false });
    if (typeof selected === "string") {
      setNativePath(selected);
      setStatus(null);
    }
  };

  const runFfmpeg = async (outExt: string) => {
    if (!nativePath) return;
    setBusy(true);
    setStatus(`FFmpeg ile .${outExt} dönüştürülüyor…`);
    try {
      const outPath = await invoke<string>("convert_with_ffmpeg", { inputPath: nativePath, outputExt: outExt });
      setStatus(`Dönüştürüldü: ${outPath}`);
    } catch (e) {
      setStatus(`FFmpeg hatası: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (initialFile) {
      setFile(initialFile);
      setStatus(null);
    }
  }, [initialFile]);

  useEffect(() => {
    if (isTauriRuntime()) {
      void invoke<boolean>("check_ffmpeg").then(setHasFfmpeg).catch(() => setHasFfmpeg(false));
    }
  }, []);

  const stem = file?.name.replace(/\.[^.]+$/, "") || "cikti";
  const ext = file?.name.split(".").pop()?.toLowerCase() || "";
  const isImage = file?.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "svg", "gif", "bmp"].includes(ext);
  const isAudio = file?.type.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg", "flac", "aac"].includes(ext);
  const isVideo = file?.type.startsWith("video/") || ["mp4", "mov", "webm", "mkv", "avi"].includes(ext);
  const isCsv = ext === "csv";
  const isJson = ext === "json";

  const convertImage = async (target: "image/webp" | "image/png" | "image/jpeg" | "ico" | "pdf") => {
    if (!file) return;
    setBusy(true);
    setStatus("Dönüştürülüyor…");
    try {
      const url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error("Görsel yüklenemedi."));
        img.src = url;
      });
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || 512;
      c.height = img.naturalHeight || 512;
      c.getContext("2d")?.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);

      if (target === "ico") {
        downloadBlob(await buildIcoFromCanvas(c), `${stem}.ico`);
      } else if (target === "pdf") {
        const pngBlob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
        if (!pngBlob) throw new Error("PNG üretilemedi.");
        const doc = await PDFDocument.create();
        const emb = await doc.embedPng(await pngBlob.arrayBuffer());
        const page = doc.addPage([emb.width, emb.height]);
        page.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
        downloadBlob(new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }), `${stem}.pdf`);
      } else {
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, target, 0.9));
        if (!blob) throw new Error("Dönüştürme başarısız.");
        const outExt = target === "image/png" ? "png" : target === "image/jpeg" ? "jpg" : "webp";
        downloadBlob(blob, `${stem}.${outExt}`);
      }
      setStatus("Dönüştürme tamamlandı.");
    } catch (e) {
      setStatus(`Hata: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const extractWav = async () => {
    if (!file) return;
    setBusy(true);
    setStatus("WAV çıkarılıyor…");
    try {
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(await file.arrayBuffer());
      await ctx.close();
      downloadBlob(encodeWav(decoded), `${stem}.wav`);
      setStatus("WAV dosyası indirildi.");
    } catch (e) {
      setStatus(`Ses çıkarılamadı: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const convertData = async (mode: "csv2json" | "json2csv") => {
    if (!file) return;
    const raw = await file.text();
    if (mode === "csv2json") {
      const lines = raw.trim().split(/\r?\n/).filter(Boolean);
      const headers = lines[0].split(",").map((h) => h.trim());
      const rows = lines.slice(1).map((l) => {
        const cols = l.split(",");
        const obj: Record<string, string> = {};
        headers.forEach((h, i) => { obj[h] = (cols[i] ?? "").trim(); });
        return obj;
      });
      downloadBlob(new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }), `${stem}.json`);
    } else {
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || !arr.length) throw new Error("JSON dizisi gerekli.");
      const keys = Object.keys(arr[0]);
      const csv = [keys.join(","), ...arr.map((r) => keys.map((k) => String(r[k] ?? "")).join(","))].join("\n");
      downloadBlob(new Blob([csv], { type: "text/csv" }), `${stem}.csv`);
    }
    setStatus("Veri dosyası dönüştürüldü.");
  };

  return (
    <div className="at-stack">
      <AyarBolumu
        baslik="Evrensel Dönüştürücü (Nashi + FileConverter)"
        aciklama={`Herhangi bir dosyayı bırakın; formatı otomatik tanınır ve tek tıkla dönüştürülür.${hasFfmpeg ? " · Sistem FFmpeg hazır" : ""}`}
      >
        <div className="at-toolbar">
          <input ref={fileRef} type="file" className="at-hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFile(f); setStatus(null); } e.target.value = ""; }} />
          <Dugme gorunum="birincil" simge={Upload} onClick={() => fileRef.current?.click()}>Dosya Seç veya Bırak</Dugme>
          {file && <span><strong>{file.name}</strong> ({Math.max(1, Math.round(file.size / 1024))} KB)</span>}
        </div>
      </AyarBolumu>

      {!file ? (
        <Kart>
          <BosDurum
            simge={ArrowLeftRight}
            baslik="Dosya Bekleniyor"
            aciklama="Görsel, ses, video, CSV veya JSON dosyasını pencereye sürükleyip bırakın; uygun dönüşüm çarkı anında açılır."
            eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Dosya Seç</Dugme>}
          />
        </Kart>
      ) : (
        <Kart>
          <div className="at-stack">
            <strong>Hedef Formatı Seçin ({ext.toUpperCase() || "DOSYA"})</strong>
            <div className="at-tool-tabs">
              {isImage && (
                <>
                  <Dugme gorunum="birincil" simge={FileImage} disabled={busy} onClick={() => void convertImage("image/webp")}>→ WebP</Dugme>
                  <Dugme gorunum="ikincil" simge={FileImage} disabled={busy} onClick={() => void convertImage("image/png")}>→ PNG</Dugme>
                  <Dugme gorunum="ikincil" simge={FileImage} disabled={busy} onClick={() => void convertImage("image/jpeg")}>→ JPEG</Dugme>
                  <Dugme gorunum="ikincil" simge={Download} disabled={busy} onClick={() => void convertImage("ico")}>→ .ICO</Dugme>
                  <Dugme gorunum="ikincil" simge={Download} disabled={busy} onClick={() => void convertImage("pdf")}>→ PDF</Dugme>
                </>
              )}
              {(isAudio || isVideo) && (
                <>
                  <Dugme gorunum="birincil" simge={FileAudio} disabled={busy} onClick={() => void extractWav()}>→ WAV (Ses)</Dugme>
                  {isVideo && (
                    <Dugme gorunum="ikincil" simge={Film} disabled={busy} onClick={() => setStatus("Video kırpma/kurgu için sol menüden Video sekmesini kullanın.")}>
                      Video Kurguya Geç
                    </Dugme>
                  )}
                </>
              )}
              {isCsv && <Dugme gorunum="birincil" simge={Download} onClick={() => void convertData("csv2json")}>→ JSON</Dugme>}
              {isJson && <Dugme gorunum="birincil" simge={Download} onClick={() => void convertData("json2csv")}>→ CSV</Dugme>}
            </div>
          </div>
        </Kart>
      )}

      {isTauriRuntime() && hasFfmpeg && (
        <AyarBolumu baslik="FFmpeg Tam Format Dönüştürücü" aciklama={nativePath ? `Seçili: ${nativePath}` : "MP4, MOV, MKV, MP3, FLAC, AAC, GIF dönüşümü için diskten dosya seçin."}>
          <div className="at-tool-tabs">
            <Dugme gorunum={nativePath ? "ikincil" : "birincil"} simge={Upload} onClick={() => void pickNativeFile()}>Diskten Dosya Seç</Dugme>
            {nativePath && ["mp4", "mov", "mkv", "webm", "mp3", "m4a", "wav", "flac", "gif"].map((fmt) => (
              <Dugme key={fmt} gorunum="ikincil" disabled={busy} onClick={() => void runFfmpeg(fmt)}>→ {fmt.toUpperCase()}</Dugme>
            ))}
          </div>
        </AyarBolumu>
      )}

      {status && <Kart><span>{status}</span></Kart>}
    </div>
  );
};
