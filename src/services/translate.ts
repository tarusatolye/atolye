import { pipeline, type TranslationPipeline } from "@huggingface/transformers";

export type TranslateDirection = "tr-en" | "en-tr";

const MODELS: Record<TranslateDirection, string> = {
  "tr-en": "Xenova/opus-mt-tr-en",
  "en-tr": "Xenova/opus-mt-en-tr",
};

const cache = new Map<TranslateDirection, Promise<TranslationPipeline>>();

async function getTranslator(
  dir: TranslateDirection,
  onStatus?: (msg: string) => void
): Promise<TranslationPipeline> {
  const existing = cache.get(dir);
  if (existing) return existing;

  const modelId = MODELS[dir];
  onStatus?.(`Yerel çeviri modeli (${dir.toUpperCase()}) hazırlanıyor…`);

  const p = (pipeline("translation", modelId, {
    dtype: "q8",
    progress_callback: (ev: { status?: string; progress?: number }) => {
      if (ev.status === "progress" && typeof ev.progress === "number") {
        onStatus?.(`Çeviri modeli indiriliyor: %${Math.round(ev.progress)}`);
      }
    },
  }) as unknown) as Promise<TranslationPipeline>;

  cache.set(dir, p);
  try {
    return await p;
  } catch (e) {
    cache.delete(dir);
    throw e;
  }
}

export async function translateLocal(
  text: string,
  dir: TranslateDirection,
  onStatus?: (msg: string) => void
): Promise<string> {
  const pipe = await getTranslator(dir, onStatus);
  onStatus?.("Yerel modelle çevriliyor…");
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  for (const line of lines) {
    if (!line.trim()) {
      out.push("");
      continue;
    }
    const res = await pipe(line);
    const first = Array.isArray(res) ? res[0] : res;
    out.push((first as { translation_text?: string })?.translation_text ?? "");
  }
  return out.join("\n").trim();
}
