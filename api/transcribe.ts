declare const process: { env: Record<string, string | undefined> };
declare const Buffer: { from(value: string, encoding: string): Uint8Array };

type Request = { method?: string; body?: unknown; headers?: Record<string, string | string[] | undefined> };
type Response = { status: (code: number) => Response; json: (value: unknown) => void };

const MAX_BASE64_LENGTH = 3_500_000;

export const config = {
  api: { bodyParser: { sizeLimit: "4mb" } },
};

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  const body = (req.body ?? {}) as {
    audioBase64?: string;
    mimeType?: string;
    provider?: "whisper" | "gemini";
    language?: string;
  };
  const audioBase64 = body.audioBase64;
  const mimeType = body.mimeType || "audio/mp4";
  const provider = body.provider === "gemini" ? "gemini" : "whisper";
  const language = body.language || "ar-EG";
  const languageSettings: Record<string, { code: string; instruction: string }> = {
    "ar-EG": { code: "ar", instruction: "فرّغ التسجيل الصوتي إلى نص كما نُطق باللهجة المصرية، دون مقدمات أو تعليقات. أعد النص فقط." },
    "en-US": { code: "en", instruction: "Transcribe the spoken audio accurately in English. Return only the transcript, without introductions or comments." },
    "fr-FR": { code: "fr", instruction: "Transcrivez fidèlement l’audio en français. Retournez uniquement la transcription, sans introduction ni commentaire." },
    "es-ES": { code: "es", instruction: "Transcribe el audio fielmente en español. Devuelve solo la transcripción, sin introducciones ni comentarios." },
  };
  const selectedLanguage = languageSettings[language];
  if (!selectedLanguage) {
    res.status(400).json({ error: "لغة التسجيل غير مدعومة." });
    return;
  }

  if (!audioBase64 || typeof audioBase64 !== "string") {
    res.status(400).json({ error: "لم يصل ملف صوت صالح." });
    return;
  }
  if (audioBase64.length > MAX_BASE64_LENGTH) {
    res.status(413).json({ error: "التسجيل أكبر من الحد المسموح. قصّر التسجيل ثم أعد المحاولة." });
    return;
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(audioBase64)) {
    res.status(400).json({ error: "صيغة بيانات التسجيل غير صالحة." });
    return;
  }
  const allowedMimeTypes = new Set(["audio/mp4", "audio/wav", "audio/3gpp", "audio/mpeg", "audio/aac", "audio/ogg"]);
  if (!allowedMimeTypes.has(mimeType)) {
    res.status(415).json({ error: "نوع الملف الصوتي غير مدعوم." });
    return;
  }

  let upstreamFailureStatus = 502;
  try {
    if (provider === "gemini") {
      const key = process.env.GEMINI_API_KEY;
      if (!key) {
        res.status(424).json({ error: "خدمة Gemini غير مهيأة على الخادم. أضف GEMINI_API_KEY في إعدادات Vercel." });
        return;
      }
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: selectedLanguage.instruction },
                { inlineData: { mimeType, data: audioBase64 } },
              ],
            }],
            generationConfig: { temperature: 0 },
          }),
        },
      );
      const result = await response.json() as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };
      if (!response.ok) {
        upstreamFailureStatus = response.status === 429 ? 429 : response.status >= 500 ? 503 : 400;
        throw new Error(result.error?.message || "فشل التحويل عبر Gemini.");
      }
      const text = result.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("").trim();
      if (!text) throw new Error("لم يستخرج Gemini نصًا من التسجيل.");
      res.status(200).json({ text, provider });
      return;
    }

    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      res.status(424).json({ error: "خدمة Whisper غير مهيأة على الخادم. أضف OPENAI_API_KEY في إعدادات Vercel." });
      return;
    }
    const bytes = Buffer.from(audioBase64, "base64");
    const form = new FormData();
    form.append("file", new Blob([Uint8Array.from(bytes)], { type: mimeType }), mimeType.includes("wav") ? "recording.wav" : "recording.m4a");
    form.append("model", "whisper-1");
    form.append("language", selectedLanguage.code);
    if (language === "ar-EG") form.append("prompt", "تسجيل صوتي باللهجة المصرية العامية في مصر.");
    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
    });
    const result = await response.json() as { text?: string; error?: { message?: string } };
    if (!response.ok) {
      upstreamFailureStatus = response.status === 429 ? 429 : response.status >= 500 ? 503 : 400;
      throw new Error(result.error?.message || "فشل التحويل عبر Whisper.");
    }
    if (!result.text?.trim()) throw new Error("لم يستخرج Whisper نصًا من التسجيل.");
    res.status(200).json({ text: result.text.trim(), provider });
  } catch (error) {
    const message = error instanceof Error ? error.message : "تعذر تحويل التسجيل.";
    res.status(upstreamFailureStatus).json({ error: message });
  }
}
