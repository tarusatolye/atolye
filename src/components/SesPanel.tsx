import React, { useEffect, useRef, useState } from "react";
import { AudioWaveform, Copy, Download, FileAudio, Layers, Mic, Music, Play, Scissors, Square, Trash2, Upload } from "lucide-react";
import { audioBufferTo16kMono, transcribeAudio16k, type WhisperModelId } from "../services/whisper";
import { concatAudioBuffers, encodeWav } from "../utils/wav";
import { AracKatalogu, AracUstBar, type AracTanimi } from "./AracSecici";
import { Anahtar, AyarBolumu, AyarSatiri, BosDurum, Dugme, Kart, Kaydirici, Secim, SimgeDugmesi } from "./ayarlar";

type AudioTool = "trim" | "extract" | "transcribe" | "join" | "tone" | "record";

const AUDIO_TOOLS: Array<AracTanimi<AudioTool>> = [
  { id: "trim", baslik: "Ses Kırpma", aciklama: "Dalga formu üzerinde kes, ses seviyesi ve Fade uygula.", ikon: Scissors },
  { id: "extract", baslik: "Videodan Ses Çıkar", aciklama: "MP4/MOV videodan ses kanalını .wav olarak ayır.", ikon: FileAudio },
  { id: "transcribe", baslik: "Whisper Deşifre", aciklama: "Ses veya video dosyasını cihazda metne çevir.", ikon: Mic },
  { id: "join", baslik: "Ses Birleştir", aciklama: "Birden fazla ses dosyasını art arda birleştir.", ikon: Layers },
  { id: "tone", baslik: "Ton Üretici", aciklama: "İstediğin frekans ve dalgada test sesi üret.", ikon: AudioWaveform },
  { id: "record", baslik: "Mikrofon Kaydı", aciklama: "Mikrofondan doğrudan yerel ses kaydı al.", ikon: Music },
];

const WAVE_TYPES = [
  { value: "sine", label: "Sinüs (Sine)" },
  { value: "square", label: "Kare (Square)" },
  { value: "sawtooth", label: "Testere (Sawtooth)" },
  { value: "triangle", label: "Üçgen (Triangle)" },
];

function triggerDownload(blob: Blob, name: string) {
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

export const SesPanel: React.FC<Props> = ({ whisperModel, voiceLang, initialFile }) => {
  const [tool, setTool] = useState<AudioTool | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [audioBuf, setAudioBuf] = useState<AudioBuffer | null>(null);
  const [audioName, setAudioName] = useState("ses");
  const [startPct, setStartPct] = useState(0);
  const [endPct, setEndPct] = useState(100);
  const [gainPct, setGainPct] = useState(100);
  const [fadeIn, setFadeIn] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [joinFiles, setJoinFiles] = useState<File[]>([]);
  const [gapSec, setGapSec] = useState(0);
  const [freq, setFreq] = useState(440);
  const [waveType, setWaveType] = useState<OscillatorType>("sine");
  const [recording, setRecording] = useState(false);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [recBlob, setRecBlob] = useState<Blob | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [transcribing, setTranscribing] = useState(false);

  const waveCanvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const srcNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const getCtx = () => (audioCtxRef.current ??= new AudioContext());

  const stopPlayback = () => {
    try { srcNodeRef.current?.stop(); } catch { /* ignore */ }
    try { oscRef.current?.stop(); } catch { /* ignore */ }
    srcNodeRef.current = null;
    oscRef.current = null;
    setPlaying(false);
  };

  useEffect(() => () => stopPlayback(), []);

  useEffect(() => {
    if (initialFile) {
      setTool((t) => t ?? "trim");
      void loadAudio(initialFile);
    }
  }, [initialFile]);

  useEffect(() => {
    if (!audioBuf || tool !== "trim") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") { e.preventDefault(); playTrimmed(); }
      else if (e.key === "i" || e.key === "I") setStartPct((p) => Math.min(endPct - 5, p + 5));
      else if (e.key === "o" || e.key === "O") setEndPct((p) => Math.max(startPct + 5, p - 5));
      else if (e.key === "ArrowLeft") setStartPct((p) => Math.max(0, p - 2));
      else if (e.key === "ArrowRight") setEndPct((p) => Math.min(100, p + 2));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [audioBuf, tool, startPct, endPct, playing]);

  useEffect(() => {
    if (!audioBuf || !waveCanvasRef.current) return;
    const canvas = waveCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cs = getComputedStyle(document.documentElement);
    const accent = cs.getPropertyValue("--accent").trim() || "Highlight";
    const muted = cs.getPropertyValue("--muted").trim() || "GrayText";
    const bg = cs.getPropertyValue("--input-bg").trim() || "Canvas";

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const data = audioBuf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / w));
    const mid = h / 2;

    for (let x = 0; x < w; x++) {
      let min = 1, max = -1;
      for (let i = 0; i < step; i++) {
        const v = data[x * step + i] ?? 0;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      const pct = (x / w) * 100;
      ctx.fillStyle = pct >= startPct && pct <= endPct ? accent : muted;
      ctx.fillRect(x, mid + min * mid * 0.9, 1, Math.max(2, (max - min) * mid * 0.9));
    }
  }, [audioBuf, startPct, endPct]);

  const loadAudio = async (file: File) => {
    stopPlayback();
    setStatus("Çözümleniyor…");
    try {
      const decoded = await getCtx().decodeAudioData(await file.arrayBuffer());
      setAudioBuf(decoded);
      setAudioName(file.name.replace(/\.[^.]+$/, "") || "ses");
      setStartPct(0);
      setEndPct(100);
      setStatus(`${file.name} · ${decoded.duration.toFixed(2)} sn · ${decoded.sampleRate} Hz`);
    } catch (e) {
      setStatus(`Ses çözümlenemedi: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const playTrimmed = () => {
    if (!audioBuf) return;
    if (playing) return stopPlayback();
    const ctx = getCtx();
    const s = (audioBuf.duration * Math.min(startPct, endPct)) / 100;
    const e = (audioBuf.duration * Math.max(startPct, endPct)) / 100;
    const node = ctx.createBufferSource();
    node.buffer = audioBuf;
    const g = ctx.createGain();
    g.gain.value = gainPct / 100;
    node.connect(g).connect(ctx.destination);
    node.onended = () => setPlaying(false);
    node.start(0, s, Math.max(0.05, e - s));
    srcNodeRef.current = node;
    setPlaying(true);
  };

  const exportWav = () => {
    if (!audioBuf) return;
    const s = (audioBuf.duration * Math.min(startPct, endPct)) / 100;
    const e = (audioBuf.duration * Math.max(startPct, endPct)) / 100;
    triggerDownload(encodeWav(audioBuf, s, e, gainPct / 100, fadeIn ? 0.8 : 0, fadeOut ? 0.8 : 0), `${audioName}-atolye.wav`);
    setStatus("WAV dosyası indirildi.");
  };

  const runTranscribe = async () => {
    if (!audioBuf) return;
    setTranscribing(true);
    setTranscript(null);
    try {
      const samples = await audioBufferTo16kMono(audioBuf);
      const text = await transcribeAudio16k(samples, { lang: voiceLang, model: whisperModel, onStatus: setStatus });
      setTranscript(text || "(Konuşma algılanamadı)");
      setStatus("Yerel Whisper deşifresi tamamlandı.");
    } catch (e) {
      setStatus(`Whisper hatası: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setTranscribing(false);
    }
  };

  const joinAudios = async () => {
    if (joinFiles.length < 2) return setStatus("En az 2 ses dosyası seçin.");
    setStatus("Birleştiriliyor…");
    try {
      const ctx = getCtx();
      const bufs: AudioBuffer[] = [];
      for (const f of joinFiles) bufs.push(await ctx.decodeAudioData(await f.arrayBuffer()));
      const merged = concatAudioBuffers(ctx, bufs, gapSec);
      triggerDownload(encodeWav(merged), "atolye-birlesik-ses.wav");
      setStatus(`${joinFiles.length} ses birleştirildi (${merged.duration.toFixed(1)} sn).`);
    } catch (e) {
      setStatus(`Birleştirme hatası: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const toggleTone = () => {
    if (playing) return stopPlayback();
    const osc = getCtx().createOscillator();
    osc.type = waveType;
    osc.frequency.value = freq;
    const g = getCtx().createGain();
    g.gain.value = 0.2;
    osc.connect(g).connect(getCtx().destination);
    osc.start();
    oscRef.current = osc;
    setPlaying(true);
  };

  const exportTone = () => {
    const sr = 44100;
    const buf = getCtx().createBuffer(1, sr * 2, sr);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < sr * 2; i++) {
      const t = i / sr;
      const ph = (t * freq) % 1;
      ch[i] = waveType === "sine" ? Math.sin(2 * Math.PI * freq * t) * 0.4
        : waveType === "square" ? (ph < 0.5 ? 0.35 : -0.35)
        : waveType === "sawtooth" ? (ph * 2 - 1) * 0.35
        : (1 - 4 * Math.abs(ph - 0.5)) * 0.4;
    }
    triggerDownload(encodeWav(buf), `atolye-ton-${freq}hz.wav`);
  };

  const startMic = async () => {
    setStatus(null);
    setRecBlob(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: BlobPart[] = [];
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        setRecBlob(blob);
        setRecUrl((p) => { if (p) URL.revokeObjectURL(p); return URL.createObjectURL(blob); });
        stream.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        setStatus("Ses kaydı tamamlandı.");
      };
      mediaRecRef.current = mr;
      mr.start();
      setRecording(true);
      setStatus("Mikrofon kaydediliyor…");
    } catch (e) {
      setStatus(`Mikrofon açılamadı: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const activeMeta = AUDIO_TOOLS.find((m) => m.id === tool);

  if (!tool || !activeMeta) {
    return (
      <AracKatalogu
        baslik="Ses Atölyesi"
        aciklama="Kullanmak istediğin ses aracını seç; tüm ses ve Whisper işlemleri cihazında yerel çalışır."
        araclar={AUDIO_TOOLS}
        onSec={(id) => { stopPlayback(); setStatus(null); setTool(id); }}
      />
    );
  }

  return (
    <div className="at-stack">
      <AracUstBar
        grupBaslik="Tüm Ses Araçları"
        aracBaslik={activeMeta.baslik}
        aracAciklama={activeMeta.aciklama}
        onGeri={() => { stopPlayback(); setStatus(null); setTool(null); }}
      />

      {(tool === "trim" || tool === "extract" || tool === "transcribe") && (
        <>
          <Kart>
            <div className="at-toolbar">
              <input ref={fileRef} type="file" className="at-hidden" accept={tool === "extract" ? "video/*" : "audio/*,video/*"} onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadAudio(f); e.target.value = ""; }} />
              <Dugme gorunum="birincil" simge={Upload} onClick={() => fileRef.current?.click()}>{tool === "extract" ? "Video Seç" : "Ses / Video Seç"}</Dugme>
              {audioBuf && tool !== "transcribe" && (
                <div className="at-actions">
                  <Dugme gorunum="ikincil" simge={playing ? Square : Play} onClick={playTrimmed}>{playing ? "Durdur" : "Önizle"}</Dugme>
                  <Dugme gorunum="birincil" simge={Download} onClick={exportWav}>WAV İndir</Dugme>
                </div>
              )}
              {audioBuf && tool === "transcribe" && (
                <Dugme gorunum="birincil" simge={FileAudio} disabled={transcribing} onClick={() => void runTranscribe()}>{transcribing ? "Çözülüyor…" : "Whisper ile Deşifre Et"}</Dugme>
              )}
            </div>
          </Kart>
          {!audioBuf ? (
            <Kart><BosDurum simge={Music} baslik="Dosya Bekleniyor" aciklama="Ses veya video dosyası seçin." eylem={<Dugme gorunum="birincil" onClick={() => fileRef.current?.click()}>Dosya Seç</Dugme>} /></Kart>
          ) : tool === "transcribe" ? (
            transcript && (
              <Kart>
                <div className="at-stack">
                  <div className="at-toolbar"><strong>Transkript</strong><Dugme gorunum="ikincil" simge={Copy} onClick={() => void navigator.clipboard.writeText(transcript)}>Kopyala</Dugme></div>
                  <pre className="at-msg-body">{transcript}</pre>
                </div>
              </Kart>
            )
          ) : (
            <>
              <Kart><canvas ref={waveCanvasRef} width={680} height={110} className="at-wave-canvas" /></Kart>
              <AyarBolumu>
                <AyarSatiri etiket={`Başlangıç (%${startPct})`}><Kaydirici min={0} max={95} adim={1} deger={startPct} onDegis={setStartPct} etiket="Başlangıç" /></AyarSatiri>
                <AyarSatiri etiket={`Bitiş (%${endPct})`}><Kaydirici min={5} max={100} adim={1} deger={endPct} onDegis={setEndPct} etiket="Bitiş" /></AyarSatiri>
                <AyarSatiri etiket={`Ses Seviyesi (%${gainPct})`}><Kaydirici min={25} max={200} adim={5} deger={gainPct} onDegis={setGainPct} etiket="Seviye" /></AyarSatiri>
                <AyarSatiri etiket="Fade-In"><Anahtar acik={fadeIn} onDegis={setFadeIn} etiket="Fade-In" /></AyarSatiri>
                <AyarSatiri etiket="Fade-Out"><Anahtar acik={fadeOut} onDegis={setFadeOut} etiket="Fade-Out" /></AyarSatiri>
              </AyarBolumu>
            </>
          )}
        </>
      )}

      {tool === "join" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              <input ref={fileRef} type="file" className="at-hidden" multiple accept="audio/*" onChange={(e) => { const list = Array.from(e.target.files ?? []); if (list.length) setJoinFiles((p) => [...p, ...list]); e.target.value = ""; }} />
              <Dugme gorunum="ikincil" simge={Upload} onClick={() => fileRef.current?.click()}>Ses Ekle</Dugme>
              {joinFiles.length >= 2 && <Dugme gorunum="birincil" simge={Download} onClick={() => void joinAudios()}>Birleştir (.wav)</Dugme>}
            </div>
            <AyarSatiri etiket={`Ara Boşluk (${gapSec} sn)`}><Kaydirici min={0} max={5} adim={0.5} deger={gapSec} onDegis={setGapSec} etiket="Boşluk" /></AyarSatiri>
            {joinFiles.length > 0 && (
              <div className="at-file-list">
                {joinFiles.map((f, i) => (
                  <div key={`${f.name}-${i}`} className="at-file-row">
                    <span>{i + 1}. {f.name}</span>
                    <SimgeDugmesi simge={Trash2} etiket="Çıkar" onClick={() => setJoinFiles((p) => p.filter((_, idx) => idx !== i))} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </Kart>
      )}

      {tool === "tone" && (
        <AyarBolumu>
          <AyarSatiri etiket={`Frekans (${freq} Hz)`}><Kaydirici min={40} max={2000} adim={10} deger={freq} onDegis={setFreq} etiket="Frekans" /></AyarSatiri>
          <AyarSatiri etiket="Dalga Biçimi"><Secim deger={waveType} secenekler={WAVE_TYPES} onDegis={(v) => setWaveType(v as OscillatorType)} etiket="Dalga" /></AyarSatiri>
          <div className="at-toolbar">
            <Dugme gorunum="birincil" simge={playing ? Square : Play} onClick={toggleTone}>{playing ? "Durdur" : "Çal"}</Dugme>
            <Dugme gorunum="ikincil" simge={Download} onClick={exportTone}>2 sn WAV İndir</Dugme>
          </div>
        </AyarBolumu>
      )}

      {tool === "record" && (
        <Kart>
          <div className="at-stack">
            <div className="at-toolbar">
              {!recording ? (
                <Dugme gorunum="birincil" simge={Mic} onClick={() => void startMic()}>Mikrofon Kaydını Başlat</Dugme>
              ) : (
                <Dugme gorunum="tehlike" simge={Square} onClick={() => mediaRecRef.current?.stop()}>Kaydı Durdur</Dugme>
              )}
              {recBlob && <Dugme gorunum="birincil" simge={Download} onClick={() => triggerDownload(recBlob, "atolye-ses.webm")}>İndir (.webm)</Dugme>}
            </div>
            {recUrl && <audio src={recUrl} controls />}
          </div>
        </Kart>
      )}

      {status && <Kart><span>{status}</span></Kart>}
    </div>
  );
};
