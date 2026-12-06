import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, Download, Film, Pause, Play, Plus, Scissors, Square, Subtitles, Trash2, Upload, Video } from "lucide-react";
import { blobTo16kMono, transcribeAudio16k, type WhisperModelId } from "../services/whisper";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Kaydirici, Secim, SimgeDugmesi } from "./ayarlar";

type VideoTool = "editor" | "trim" | "frames" | "record";

const VIDEO_TOOLS: Array<AracTanimi<VideoTool>> = [
  { id: "editor", baslik: "OpenCut Zaman Çizelgesi", aciklama: "Klipleri sırala, böl, Whisper altyazı ekle ve dışa aktar.", ikon: Film },
  { id: "trim", baslik: "Video Kırp (In/Out)", aciklama: "Başlangıç/bitiş noktalarını seçip aralığı kes.", ikon: Scissors },
  { id: "frames", baslik: "Kare Yakala", aciklama: "Videodan istediğin saniyede yüksek kaliteli PNG al.", ikon: Camera },
  { id: "record", baslik: "Ekran Kaydı", aciklama: "Ekranını veya pencereyi sesle birlikte kaydet.", ikon: Video },
];

const ASPECTS = [
  { value: "16:9", label: "16:9 (YouTube / Yatay)" },
  { value: "9:16", label: "9:16 (Reels / Shorts)" },
  { value: "1:1", label: "1:1 (Kare)" },
];

interface ClipItem {
  id: string;
  name: string;
  url: string;
  file: File;
  duration: number;
  inPct: number;
  outPct: number;
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

interface Props {
  whisperModel: WhisperModelId;
  voiceLang: string;
  initialFile?: File | null;
}

export const VideoPanel: React.FC<Props> = ({ whisperModel, voiceLang, initialFile }) => {
  const [tool, setTool] = useState<VideoTool | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  // OpenCut-style timeline editor state
  const [clips, setClips] = useState<ClipItem[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [aspect, setAspect] = useState("16:9");
  const [overlayText, setOverlayText] = useState("");
  const [exporting, setExporting] = useState(false);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);
  const clipInputRef = useRef<HTMLInputElement>(null);

  // Frame capture & trim state
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [frameName, setFrameName] = useState("video");
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(100);
  const [trimDuration, setTrimDuration] = useState(0);
  const frameVideoRef = useRef<HTMLVideoElement>(null);
  const frameInputRef = useRef<HTMLInputElement>(null);

  // Screen recorder state
  const [recording, setRecording] = useState(false);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [recBlob, setRecBlob] = useState<Blob | null>(null);
  const mrRef = useRef<MediaRecorder | null>(null);

  const addClips = (files: File[]) => {
    files.forEach((f) => {
      const url = URL.createObjectURL(f);
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => {
        const id = `${Date.now()}-${Math.random()}`;
        setClips((prev) => [...prev, { id, name: f.name, url, file: f, duration: v.duration || 3, inPct: 0, outPct: 100 }]);
        setSelectedClipId((cur) => cur ?? id);
      };
      v.src = url;
    });
  };

  useEffect(() => {
    if (initialFile && initialFile.type.startsWith("video/")) {
      setTool((t) => t ?? "editor");
      addClips([initialFile]);
      setFrameName(initialFile.name.replace(/\.[^.]+$/, "") || "video");
      setFrameUrl(URL.createObjectURL(initialFile));
    }
  }, [initialFile]);

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? clips[0] ?? null;

  const updateSelected = (patch: Partial<ClipItem>) => {
    if (!selectedClip) return;
    setClips((prev) => prev.map((c) => (c.id === selectedClip.id ? { ...c, ...patch } : c)));
  };

  const splitSelected = () => {
    if (!selectedClip) return;
    const mid = Math.round((selectedClip.inPct + selectedClip.outPct) / 2);
    if (mid <= selectedClip.inPct + 2 || mid >= selectedClip.outPct - 2) return;
    const second: ClipItem = { ...selectedClip, id: `${Date.now()}-${Math.random()}`, name: `${selectedClip.name} (2)`, inPct: mid };
    setClips((prev) => {
      const idx = prev.findIndex((c) => c.id === selectedClip.id);
      const copy = [...prev];
      copy[idx] = { ...selectedClip, outPct: mid };
      copy.splice(idx + 1, 0, second);
      return copy;
    });
    setStatus("Klip ortadan ikiye bölündü.");
  };

  const moveClip = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= clips.length) return;
    setClips((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  useEffect(() => {
    if (tool !== "trim" || !frameUrl) return;
    const onKey = (e: KeyboardEvent) => {
      const v = frameVideoRef.current;
      if (!v || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") { e.preventDefault(); if (v.paused) void v.play(); else v.pause(); }
      else if (e.key === "ArrowLeft") v.currentTime = Math.max(0, v.currentTime - 1);
      else if (e.key === "ArrowRight") v.currentTime = Math.min(v.duration || 0, v.currentTime + 1);
      else if ((e.key === "i" || e.key === "I") && v.duration) setTrimStart(Math.round((v.currentTime / v.duration) * 100));
      else if ((e.key === "o" || e.key === "O") && v.duration) setTrimEnd(Math.round((v.currentTime / v.duration) * 100));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tool, frameUrl]);

  const autoSubtitleSelected = async () => {
    if (!selectedClip) return;
    setStatus("Seçili klipten Whisper altyazı çıkarılıyor…");
    try {
      const samples = await blobTo16kMono(selectedClip.file);
      const text = await transcribeAudio16k(samples, { lang: voiceLang, model: whisperModel, onStatus: setStatus });
      if (text) setOverlayText(text);
      setStatus("Altyazı metni eklendi.");
    } catch (e) {
      setStatus(`Whisper hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const exportTimeline = async () => {
    if (!clips.length || !canvasRef.current) return;
    setExporting(true);
    setStatus("Zaman çizelgesi dışa aktarılıyor…");
    const canvas = canvasRef.current;
    const [aw, ah] = aspect.split(":").map(Number);
    canvas.width = aw === 9 ? 720 : aw === 1 ? 720 : 1280;
    canvas.height = Math.round((canvas.width * ah) / aw);
    const ctx = canvas.getContext("2d");
    if (!ctx) { setExporting(false); return; }

    const audioCtx = new AudioContext();
    const audioDest = audioCtx.createMediaStreamDestination();
    const canvasStream = canvas.captureStream(30);
    const combined = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks(),
    ]);

    const chunks: BlobPart[] = [];
    const mr = new MediaRecorder(combined, { mimeType: "video/webm" });
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    const done = new Promise<void>((res) => { mr.onstop = () => res(); });
    mr.start();

    const cs = getComputedStyle(document.documentElement);
    const bg = cs.getPropertyValue("--card").trim() || "black";
    const textCol = cs.getPropertyValue("--text").trim() || "white";

    for (let i = 0; i < clips.length; i++) {
      const c = clips[i];
      setPlayingIdx(i);
      const v = document.createElement("video");
      v.src = c.url;
      const srcNode = audioCtx.createMediaElementSource(v);
      srcNode.connect(audioDest);
      await new Promise<void>((res) => { v.onloadedmetadata = () => res(); });
      const startSec = (c.duration * c.inPct) / 100;
      const endSec = (c.duration * c.outPct) / 100;
      v.currentTime = startSec;
      await new Promise<void>((res) => { v.onseeked = () => res(); });
      await v.play();
      await new Promise<void>((res) => {
        const draw = () => {
          if (v.currentTime >= endSec || v.ended || v.paused) { v.pause(); res(); return; }
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const scale = Math.min(canvas.width / (v.videoWidth || 1), canvas.height / (v.videoHeight || 1));
          const dw = v.videoWidth * scale;
          const dh = v.videoHeight * scale;
          ctx.drawImage(v, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
          if (overlayText.trim()) {
            ctx.fillStyle = textCol;
            ctx.font = "600 28px sans-serif";
            ctx.textAlign = "center";
            ctx.fillText(overlayText.slice(0, 80), canvas.width / 2, canvas.height - 42);
          }
          requestAnimationFrame(draw);
        };
        v.onended = () => res();
        draw();
      });
    }

    mr.stop();
    await done;
    await audioCtx.close();
    setPlayingIdx(null);
    setExporting(false);
    downloadBlob(new Blob(chunks, { type: "video/webm" }), "atolye-kurgu.webm");
    setStatus("Video kurgusu (.webm) dışa aktarıldı.");
  };

  const exportTrimmedVideo = async () => {
    const v = frameVideoRef.current;
    const c = canvasRef.current;
    if (!v || !c || !v.duration) return;
    setExporting(true);
    setStatus("Seçili aralık kesiliyor…");
    c.width = v.videoWidth || 1280;
    c.height = v.videoHeight || 720;
    const ctx = c.getContext("2d");
    if (!ctx) { setExporting(false); return; }

    const startSec = (v.duration * Math.min(trimStart, trimEnd)) / 100;
    const endSec = (v.duration * Math.max(trimStart, trimEnd)) / 100;
    v.currentTime = startSec;
    await new Promise<void>((res) => { v.onseeked = () => res(); });

    const stream = c.captureStream(30);
    const chunks: BlobPart[] = [];
    const mr = new MediaRecorder(stream, { mimeType: "video/webm" });
    mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    const done = new Promise<void>((res) => { mr.onstop = () => res(); });
    mr.start();
    await v.play();
    await new Promise<void>((res) => {
      const step = () => {
        if (v.currentTime >= endSec || v.ended || v.paused) { v.pause(); res(); return; }
        ctx.drawImage(v, 0, 0, c.width, c.height);
        requestAnimationFrame(step);
      };
      step();
    });
    mr.stop();
    await done;
    setExporting(false);
    downloadBlob(new Blob(chunks, { type: "video/webm" }), `${frameName}-kirpilmis.webm`);
    setStatus("Video aralığı (.webm) indirildi.");
  };

  const captureFrame = () => {
    const v = frameVideoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
    c.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, `${frameName}-kare-${v.currentTime.toFixed(2)}s.png`);
        setStatus(`Kare yakalandı (${v.currentTime.toFixed(2)} sn).`);
      }
    }, "image/png");
  };

  const startScreenRec = async () => {
    setStatus(null);
    setRecBlob(null);
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        setRecBlob(blob);
        setRecUrl((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(blob); });
        stream.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        setStatus("Ekran kaydı tamamlandı.");
      };
      mrRef.current = mr;
      mr.start();
      setRecording(true);
      setStatus("Ekran kaydediliyor…");
    } catch (e) {
      setStatus(`Ekran kaydı başlatılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const activeMeta = VIDEO_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Video Atölyesi"
        aciklama="Kullanmak istediğin video aracını seç; kurgu, kırpma ve kayıt cihazında yerel çalışır."
        araclar={VIDEO_TOOLS}
        onSec={(id) => { setStatus(null); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Video Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { setStatus(null); setTool(null); }}
      />

      {tool === "editor" && (
        <>
          <AyarBolumu>
            <AyarSatiri etiket="Tuval Oranı"><Secim deger={aspect} secenekler={ASPECTS} onDegis={setAspect} etiket="Tuval Oranı" /></AyarSatiri>
            <AyarSatiri etiket="Alt Yazı / Başlık Katmanı">
              <div className="at-actions">
                <input type="text" className="at-text-input" value={overlayText} onChange={(e) => setOverlayText(e.target.value)} placeholder="Video üzerine metin…" />
                {selectedClip && <Dugme gorunum="ikincil" simge={Subtitles} onClick={() => void autoSubtitleSelected()}>Whisper Altyazı</Dugme>}
              </div>
            </AyarSatiri>
            <div className="at-toolbar">
              <input ref={clipInputRef} type="file" className="at-hidden" multiple accept="video/*" onChange={(e) => { addClips(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
              <div className="at-actions">
                <Dugme gorunum="ikincil" simge={Plus} onClick={() => clipInputRef.current?.click()}>Klip Ekle</Dugme>
                {selectedClip && <Dugme gorunum="ikincil" simge={Scissors} onClick={splitSelected}>Klibi Böl (Split)</Dugme>}
              </div>
              {clips.length > 0 && (
                <Dugme gorunum="birincil" simge={Play} disabled={exporting} onClick={() => void exportTimeline()}>
                  {exporting ? `Dışa Aktarılıyor (${(playingIdx ?? 0) + 1}/${clips.length})…` : "Kurgula ve İndir (.webm)"}
                </Dugme>
              )}
            </div>
          </AyarBolumu>

          {clips.length === 0 ? (
            <Kart><BosDurum simge={Film} baslik="Zaman Çizelgesi Boş" aciklama="Video klipleri ekleyin, zaman çizelgesinde kırpın/bölün, altyazı ekleyin ve dışa aktarın." eylem={<Dugme gorunum="birincil" onClick={() => clipInputRef.current?.click()}>Video Klip Ekle</Dugme>} /></Kart>
          ) : (
            <>
              {selectedClip && (
                <Kart>
                  <div className="at-stack">
                    <div className="at-toolbar">
                      <strong>Önizleme: {selectedClip.name}</strong>
                      <Dugme gorunum="ikincil" simge={previewPlaying ? Pause : Play} onClick={() => {
                        const v = previewVideoRef.current;
                        if (!v) return;
                        if (v.paused) { void v.play(); setPreviewPlaying(true); }
                        else { v.pause(); setPreviewPlaying(false); }
                      }}>{previewPlaying ? "Duraklat" : "Oynat"}</Dugme>
                    </div>
                    <video ref={previewVideoRef} src={selectedClip.url} controls className="at-video-preview" onPlay={() => setPreviewPlaying(true)} onPause={() => setPreviewPlaying(false)} />
                    <AyarSatiri etiket={`Klip Başlangıç (%${selectedClip.inPct})`}><Kaydirici min={0} max={90} adim={1} deger={selectedClip.inPct} onDegis={(v) => updateSelected({ inPct: Math.min(v, selectedClip.outPct - 5) })} etiket="In" /></AyarSatiri>
                    <AyarSatiri etiket={`Klip Bitiş (%${selectedClip.outPct})`}><Kaydirici min={10} max={100} adim={1} deger={selectedClip.outPct} onDegis={(v) => updateSelected({ outPct: Math.max(v, selectedClip.inPct + 5) })} etiket="Out" /></AyarSatiri>
                  </div>
                </Kart>
              )}
              <Kart>
                <div className="at-stack">
                  <strong>Zaman Çizelgesi ({clips.length} klip)</strong>
                  <div className="at-timeline-track">
                    {clips.map((c, idx) => (
                      <div key={c.id} className="at-timeline-clip">
                        <Dugme gorunum={selectedClip?.id === c.id ? "birincil" : "ikincil"} onClick={() => setSelectedClipId(c.id)}>
                          {idx + 1}. {c.name} ({((c.duration * (c.outPct - c.inPct)) / 100).toFixed(1)}s)
                        </Dugme>
                        <SimgeDugmesi simge={ArrowUp} etiket="Öne taşı" onClick={() => moveClip(idx, -1)} />
                        <SimgeDugmesi simge={ArrowDown} etiket="Arkaya taşı" onClick={() => moveClip(idx, 1)} />
                        <SimgeDugmesi simge={Trash2} etiket="Sil" onClick={() => setClips((p) => p.filter((x) => x.id !== c.id))} />
                      </div>
                    ))}
                  </div>
                </div>
              </Kart>
            </>
          )}
        </>
      )}

      {tool === "trim" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              <input ref={frameInputRef} type="file" className="at-hidden" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFrameName(f.name.replace(/\.[^.]+$/, "") || "video"); setFrameUrl((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(f); }); } e.target.value = ""; }} />
              <Dugme gorunum="birincil" simge={Upload} onClick={() => frameInputRef.current?.click()}>Video Seç</Dugme>
              {frameUrl && <Dugme gorunum="birincil" simge={Scissors} disabled={exporting} onClick={() => void exportTrimmedVideo()}>{exporting ? "Kesiliyor…" : "Aralığı İndir (.webm)"}</Dugme>}
            </div>
            {!frameUrl ? (
              <BosDurum simge={Scissors} baslik="Video Seçilmedi" aciklama="Kısayollar: Space (oynat), ←/→ (1 sn), I/O (başlangıç/bitiş işaretle)." />
            ) : (
              <>
                <video ref={frameVideoRef} src={frameUrl} controls className="at-video-preview" onLoadedMetadata={(e) => setTrimDuration(e.currentTarget.duration || 0)} />
                <AyarSatiri etiket={`Başlangıç (%${trimStart} · ${((trimDuration * trimStart) / 100).toFixed(1)} sn)`}><Kaydirici min={0} max={95} adim={1} deger={trimStart} onDegis={setTrimStart} etiket="Başlangıç" /></AyarSatiri>
                <AyarSatiri etiket={`Bitiş (%${trimEnd} · ${((trimDuration * trimEnd) / 100).toFixed(1)} sn)`}><Kaydirici min={5} max={100} adim={1} deger={trimEnd} onDegis={setTrimEnd} etiket="Bitiş" /></AyarSatiri>
              </>
            )}
          </div>
        </Kart>
      )}

      {tool === "frames" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              <input ref={frameInputRef} type="file" className="at-hidden" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setFrameName(f.name.replace(/\.[^.]+$/, "") || "video"); setFrameUrl((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(f); }); } e.target.value = ""; }} />
              <Dugme gorunum="birincil" simge={Upload} onClick={() => frameInputRef.current?.click()}>Video Seç</Dugme>
              {frameUrl && <Dugme gorunum="birincil" simge={Camera} onClick={captureFrame}>Bu Kareyi PNG Kaydet</Dugme>}
            </div>
            {!frameUrl ? (
              <BosDurum simge={Camera} baslik="Video Seçilmedi" aciklama="Videoyu istediğiniz saniyeye sarıp yüksek çözünürlüklü PNG kare yakalayın." />
            ) : (
              <video ref={frameVideoRef} src={frameUrl} controls className="at-video-preview" />
            )}
          </div>
        </Kart>
      )}

      {tool === "record" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              {!recording ? (
                <Dugme gorunum="birincil" simge={Video} onClick={() => void startScreenRec()}>Ekran Kaydını Başlat</Dugme>
              ) : (
                <Dugme gorunum="tehlike" simge={Square} onClick={() => mrRef.current?.stop()}>Kaydı Durdur</Dugme>
              )}
              {recBlob && <Dugme gorunum="birincil" simge={Download} onClick={() => downloadBlob(recBlob, "atolye-ekran.webm")}>İndir (.webm)</Dugme>}
            </div>
            {recUrl && <video src={recUrl} controls className="at-video-preview" />}
          </div>
        </Kart>
      )}

      <canvas ref={canvasRef} className={exporting ? "at-video-preview" : "at-hidden"} />
      {status && <Kart><span>{status}</span></Kart>}
    </div>
  );
};
