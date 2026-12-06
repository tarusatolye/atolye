import type { AppConfig } from "../types/app";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
  imageBase64?: string;
}

export async function askAssistant(
  cfg: AppConfig,
  messages: ChatMessage[]
): Promise<string> {
  const clean = messages.map((m) => ({ role: m.role, content: m.content, imageBase64: m.imageBase64 }));

  if (cfg.aiProvider === "ollama") {
    const base = (cfg.ollamaUrl || "http://localhost:11434").replace(/\/+$/, "");
    const res = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: cfg.aiModel || "llama3.2",
        stream: false,
        messages: clean.map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.imageBase64 ? { images: [m.imageBase64.replace(/^data:[^;]+;base64,/, "")] } : {}),
        })),
      }),
    });
    if (!res.ok) throw new Error(`Ollama HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data?.message?.content ?? "";
  }

  if (cfg.aiProvider === "openai") {
    if (!cfg.openaiKey.trim()) throw new Error("OpenAI API anahtarı Ayarlar → Yapay Zekâ bölümünden girilmelidir.");
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.openaiKey.trim()}`,
      },
      body: JSON.stringify({
        model: cfg.aiModel || "gpt-4o-mini",
        messages: clean.map((m) =>
          m.imageBase64
            ? {
                role: m.role,
                content: [
                  { type: "text", text: m.content },
                  { type: "image_url", image_url: { url: m.imageBase64 } },
                ],
              }
            : { role: m.role, content: m.content }
        ),
      }),
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data?.choices?.[0]?.message?.content ?? "";
  }

  if (cfg.aiProvider === "gemini") {
    if (!cfg.geminiKey.trim()) throw new Error("Gemini API anahtarı Ayarlar → Yapay Zekâ bölümünden girilmelidir.");
    const model = cfg.aiModel || "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiKey.trim())}`;
    const contents = clean
      .filter((m) => m.role !== "system")
      .map((m) => {
        const parts: Array<Record<string, unknown>> = [{ text: m.content }];
        if (m.imageBase64) {
          const match = m.imageBase64.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
          }
        }
        return { role: m.role === "assistant" ? "model" : "user", parts };
      });
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents }),
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  }

  if (cfg.aiProvider === "anthropic") {
    if (!cfg.anthropicKey.trim()) throw new Error("Anthropic API anahtarı Ayarlar → Yapay Zekâ bölümünden girilmelidir.");
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": cfg.anthropicKey.trim(),
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: cfg.aiModel || "claude-3-5-haiku-latest",
        max_tokens: 2048,
        messages: clean
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role, content: m.content })),
      }),
    });
    if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data?.content?.map((c: { text?: string }) => c.text ?? "").join("") ?? "";
  }

  throw new Error("Desteklenmeyen yapay zekâ sağlayıcısı.");
}
