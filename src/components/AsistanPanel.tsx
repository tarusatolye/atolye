import React, { useRef, useState } from "react";
import { Mic, MicOff, Paperclip, Send, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { askAssistant, type ChatMessage } from "../services/ai";
import type { AppConfig } from "../types/app";
import { AyarBolumu, BosDurum, Dugme, Kart, SimgeDugmesi } from "./ayarlar";

interface Props {
  config: AppConfig;
  onOpenAiSettings: () => void;
}

const HIZLI_KOMUTLAR = [
  { label: "Özetle", prompt: "Aşağıdaki içeriği Türkçe olarak net maddeler halinde özetle:\n\n" },
  { label: "TR ↔ EN Çevir", prompt: "Aşağıdaki metni akıcı ve doğal bir şekilde çevir (Türkçeyse İngilizceye, değilse Türkçeye):\n\n" },
  { label: "Düzelt & Profesyonelleştir", prompt: "Aşağıdaki metni imla ve anlatım açısından düzeltip profesyonel hale getir:\n\n" },
  { label: "Kod Açıkla", prompt: "Aşağıdaki kodun ne yaptığını ve varsa olası hataları kısaca açıkla:\n\n" },
];

export const AsistanPanel: React.FC<Props> = ({ config, onOpenAiSettings }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [attachment, setAttachment] = useState<{ name: string; text?: string; imageBase64?: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const send = async (overrideText?: string) => {
    const raw = (overrideText ?? input).trim();
    if (!raw && !attachment) return;
    setError(null);

    let fullPrompt = raw;
    if (attachment?.text) {
      fullPrompt = `${raw ? raw + "\n\n" : ""}[Ekli Dosya: ${attachment.name}]\n\`\`\`\n${attachment.text.slice(0, 16000)}\n\`\`\``;
    }

    const userMsg: ChatMessage = {
      role: "user",
      content: fullPrompt || `[Görsel: ${attachment?.name}]`,
      imageBase64: attachment?.imageBase64,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setInput("");
    setAttachment(null);
    setBusy(true);

    try {
      const reply = await askAssistant(config, nextHistory);
      setMessages([...nextHistory, { role: "assistant", content: reply || "(Boş yanıt)" }]);
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  };

  const toggleVoice = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SR = (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    if (!SR) {
      setError("Bu sistemde yerleşik ses tanıma (SpeechRecognition) desteklenmiyor.");
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SR as any)();
    rec.lang = config.voiceLang || "tr-TR";
    rec.interimResults = false;
    rec.onresult = (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const text = ev.results?.[0]?.[0]?.transcript ?? "";
      if (text) setInput((prev) => (prev ? `${prev} ${text}` : text));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const speak = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = config.voiceLang || "tr-TR";
    window.speechSynthesis.speak(u);
  };

  const handleFile = async (file: File) => {
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        setAttachment({ name: file.name, imageBase64: String(reader.result) });
      };
      reader.readAsDataURL(file);
      return;
    }
    const text = await file.text();
    setAttachment({ name: file.name, text });
  };

  return (
    <div className="at-stack">
      <AyarBolumu
        baslik="Yapay Zekâ Asistanı"
        aciklama={`Etkin model: ${config.aiProvider.toUpperCase()} (${config.aiModel})`}
      >
        <div className="at-toolbar">
          <div className="at-chips">
            {HIZLI_KOMUTLAR.map((k) => (
              <Dugme
                key={k.label}
                gorunum="ikincil"
                onClick={() => setInput((prev) => (prev.startsWith(k.prompt) ? prev : k.prompt + prev))}
              >
                {k.label}
              </Dugme>
            ))}
          </div>
          <div className="at-actions">
            <Dugme gorunum="ikincil" onClick={onOpenAiSettings}>
              Model / API Ayarları
            </Dugme>
            {messages.length > 0 && (
              <SimgeDugmesi
                simge={Trash2}
                etiket="Sohbeti temizle"
                onClick={() => setMessages([])}
              />
            )}
          </div>
        </div>
      </AyarBolumu>

      {messages.length === 0 ? (
        <Kart>
          <BosDurum
            simge={Sparkles}
            baslik="Atölye Asistanı Hazır"
            aciklama="Sesli komut verin, metin veya belge ekleyin; Ollama ile tamamen yerel ya da kendi API anahtarınızla çalıştırın."
          />
        </Kart>
      ) : (
        <div className="at-chat-list">
          {messages.map((m, i) => (
            <Kart key={i} className={m.role === "user" ? "at-msg-user" : "at-msg-ai"}>
              <div className="at-msg-head">
                <strong>{m.role === "user" ? "Siz" : "Atölye"}</strong>
                {m.role === "assistant" && (
                  <SimgeDugmesi simge={Volume2} etiket="Sesli oku" onClick={() => speak(m.content)} />
                )}
              </div>
              {m.imageBase64 && <img src={m.imageBase64} alt="" className="at-msg-img" />}
              <pre className="at-msg-body">{m.content}</pre>
            </Kart>
          ))}
        </div>
      )}

      {error && (
        <Kart className="at-hata">
          <span>{error}</span>
        </Kart>
      )}

      <Kart>
        {attachment && (
          <div className="at-ek-satir">
            <span>Ek: {attachment.name}</span>
            <SimgeDugmesi simge={X} etiket="Eki kaldır" onClick={() => setAttachment(null)} />
          </div>
        )}
        <textarea
          className="at-textarea"
          rows={3}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Bir soru sorun, komut yazın veya dosya/görsel ekleyin…"
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <div className="at-composer-bar">
          <div className="at-actions">
            <input
              ref={fileRef}
              type="file"
              className="at-hidden"
              accept="image/*,.txt,.md,.json,.csv,.ts,.tsx,.js,.py,.rs,.html,.css,.xml,.yaml,.yml"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
            <SimgeDugmesi simge={Paperclip} etiket="Dosya veya görsel ekle" onClick={() => fileRef.current?.click()} />
            <SimgeDugmesi
              simge={listening ? MicOff : Mic}
              etiket={listening ? "Dinlemeyi durdur" : "Sesli dikte"}
              onClick={toggleVoice}
            />
          </div>
          <Dugme gorunum="birincil" simge={Send} disabled={busy} onClick={() => void send()}>
            {busy ? "Yanıtlanıyor…" : "Gönder (⌘↵)"}
          </Dugme>
        </div>
      </Kart>
    </div>
  );
};
