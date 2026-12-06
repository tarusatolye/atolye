import { pipeline, type AutomaticSpeechRecognitionPipeline } from "@huggingface/transformers";

export type WhisperModelId = "onnx-community/whisper-tiny" | "onnx-community/whisper-base";

let cachedModelId: string | null = null;
let cachedPipe: Promise<AutomaticSpeechRecognitionPipeline> | null = null;

async function getWhisperPipeline(
  modelId: WhisperModelId,
  onStatus?: (msg: string) => void
): Promise<AutomaticSpeechRecognitionPipeline> {
  if (cachedPipe && cachedModelId === modelId) return cachedPipe;
  cachedModelId = modelId;
  onStatus?.("Yerel Whisper modeli hazırlanıyor (ilk seferde önbelleğe alınır)…");

  cachedPipe = (pipeline("automatic-speech-recognition", modelId, {
    dtype: "q8",
    progress_callback: (ev: { status?: string; progress?: number; file?: string }) => {
      if (ev.status === "progress" && typeof ev.progress === "number") {
        onStatus?.(`Whisper modeli indiriliyor: %${Math.round(ev.progress)}`);
      }
    },
  }) as unknown) as Promise<AutomaticSpeechRecognitionPipeline>;

  try {
    return await cachedPipe;
  } catch (e) {
    cachedPipe = null;
    cachedModelId = null;
    throw e;
  }
}

/** Decode an audio/video Blob into 16 kHz mono Float32Array required by Whisper. */
export async function blobTo16kMono(blob: Blob): Promise<Float32Array> {
  const arr = await blob.arrayBuffer();
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(arr);
    return await audioBufferTo16kMono(decoded);
  } finally {
    await ctx.close();
  }
}

export async function audioBufferTo16kMono(decoded: AudioBuffer): Promise<Float32Array> {
  const targetRate = 16000;
  const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
  const offline = new OfflineAudioContext(1, frameCount, targetRate);
  const src = offline.createBufferSource();
  src.buffer = decoded;
  src.connect(offline.destination);
  src.start(0);
  const rendered = await offline.startRendering();
  return rendered.getChannelData(0);
}

export async function transcribeAudio16k(
  samples: Float32Array,
  opts: {
    lang?: string;
    model?: WhisperModelId;
    onStatus?: (msg: string) => void;
  } = {}
): Promise<string> {
  const model = opts.model ?? "onnx-community/whisper-tiny";
  const pipe = await getWhisperPipeline(model, opts.onStatus);
  opts.onStatus?.("Yerel Whisper ile çözülüyor…");

  const language = opts.lang?.startsWith("en") ? "english" : "turkish";
  const out = await pipe(samples, {
    language,
    task: "transcribe",
    chunk_length_s: 30,
    stride_length_s: 5,
  });

  if (Array.isArray(out)) {
    return out.map((x) => x.text ?? "").join(" ").trim();
  }
  return (out as { text?: string })?.text?.trim() ?? "";
}
