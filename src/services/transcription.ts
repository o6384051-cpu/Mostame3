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
  const response = await fetch(TRANSCRIPTION_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ audioBase64, mimeType, provider: TRANSCRIPTION_PROVIDER, language }),
  });
  const result = await response.json() as { text?: string; error?: string };
  if (!response.ok) throw new Error(result.error || "فشل تحويل التسجيل.");
  if (!result.text?.trim()) throw new Error("لم يصل نص من خدمة التحويل.");
  return result.text.trim();
}
