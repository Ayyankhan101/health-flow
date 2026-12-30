import { isLocale, OPENING_QUESTION } from "@/packages/clinical-protocol";
import { createQuestionVoice, type QuestionVoice } from "@/packages/speech";
import { AppError } from "./errors";
import { openQuestion } from "./intake";
import { consumeRateLimit } from "./rate-limit";

/** The questions are few and shared by many patients, so each is bought only once. */
const MAX_CLIPS = 300;
const clips = new Map<string, Promise<Uint8Array>>();

/** Whether there is a voice service at all; without one the page shows no controls. */
export const canReadAloud = (): boolean => createQuestionVoice() !== null;

/**
 * An MP3 of the question the patient has to answer now, or of the opening one when
 * they have no draft. The browser never sends the words: it could make the service say
 * anything. Only the question goes out, so this needs no permission from the patient.
 */
export async function readAloud(
  patientId: string,
  input: { locale: string; draft?: string; question?: string },
  voice: QuestionVoice | null = createQuestionVoice(),
): Promise<Uint8Array> {
  const { locale } = input;
  if (!isLocale(locale)) throw new AppError("invalid_locale");
  if (!voice) throw new AppError("read_aloud_failed", 503);
  const limit = await consumeRateLimit(`read-aloud:${patientId}`, 60, 600);
  if (!limit.allowed) throw new AppError("rate_limited", 429);

  // Roman Urdu is Urdu in Latin letters, which no voice can read.
  const written = locale === "roman_ur" ? "ur" : locale;
  const text = input.draft
    ? (await openQuestion(patientId, input.draft, input.question)).question.text[written]
    : OPENING_QUESTION[written];

  const key = [voice.id, written, text].join("|");
  const kept = clips.get(key);
  // Kept while it is still being made, so that patients who ask together share it.
  const clip = kept ?? voice.speak({ text, locale });
  if (!kept) {
    if (clips.size >= MAX_CLIPS) clips.delete(clips.keys().next().value!);
    clips.set(key, clip);
  }
  try {
    return await clip;
  } catch (error) {
    if (clips.get(key) === clip) clips.delete(key);
    console.error("read aloud failed:", error instanceof Error ? error.message : error);
    throw new AppError("read_aloud_failed", 502);
  }
}
