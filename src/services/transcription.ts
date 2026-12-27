declare const process: { env: Record<string, string | undefined> };

import * as FileSystem from "expo-file-system/legacy";

const TRANSCRIPTION_API_URL = process.env.EXPO_PUBLIC_TRANSCRIPTION_API_URL || "";
const TRANSCRIPTION_PROVIDER = process.env.EXPO_PUBLIC_TRANSCRIPTION_PROVIDER === "gemini" ? "gemini" : "whisper";

export async function transcribeAudioFile(uri: string, language = "ar-EG"): Promise<string> {
  if (!TRANSCRIPTION_API_URL) {
    throw new Error("لم يتم إعداد عنوان خدمة تحويل الصوت إلى نص بعد.");
  }
  const audioBase64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  if (!audioBase64) throw new Error("ملف التسجيل فارغ أو غير متاح.");
  const lowerUri = uri.toLowerCase();
  const mimeType = lowerUri.endsWith(".wav") ? "audio/wav" : lowerUri.endsWith(".3gp") ? "audio/3gpp" : "audio/mp4";
  const retryableStatuses = new Set([429, 502, 503, 504]);
  const retryDelays = [1500, 4000];
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retryDelays.length; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 55000);
    let retryableFailure = false;
    try {
      const response = await fetch(TRANSCRIPTION_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64, mimeType, provider: TRANSCRIPTION_PROVIDER, language }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => ({})) as { text?: string; error?: string };
      if (!response.ok) {
        const message = result.error || "فشل تحويل التسجيل.";
        retryableFailure = retryableStatuses.has(response.status);
        if (retryableFailure && attempt < retryDelays.length) {
          await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
          continue;
        }
        throw new Error(message);
      }
      if (!result.text?.trim()) throw new Error("لم يصل نص من خدمة التحويل.");
      return result.text.trim();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error("تعذر الاتصال بخدمة التحويل.");
      const timedOut = lastError.name === "AbortError";
      const networkFailure = lastError.name === "TypeError";
      if (attempt < retryDelays.length && (timedOut || retryableFailure || networkFailure)) {
        await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        continue;
      }
      if (timedOut) throw new Error("استغرق تحويل التسجيل وقتًا طويلًا. سيبقى محفوظًا ويمكن إعادة المحاولة.");
      throw lastError;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || new Error("تعذر تحويل التسجيل بعد عدة محاولات.");
}
