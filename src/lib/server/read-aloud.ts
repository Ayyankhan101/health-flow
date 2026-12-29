import { intakeTemplateFor, isLocale, type Locale } from "@/packages/clinical-protocol";
import { createQuestionVoice, type QuestionVoice } from "@/packages/speech";
import { AppError } from "./errors";
import { openQuestion } from "./intake";
import { consumeRateLimit } from "./rate-limit";

/** The questions are few and the same for everyone, so each is bought only once. */
const MAX_CLIPS = 300;
const clips = new Map<string, Uint8Array>();

/** What every intake begins with, whatever the type of doctor. */
export const openingQuestion = (locale: Locale): string =>
  intakeTemplateFor(null).questions.find((entry) => entry.slot === "chief_complaint")!.text[
    locale
  ];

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
    : openingQuestion(written);

  const key = [voice.id, written, text].join("|");
  const kept = clips.get(key);
  if (kept) return kept;
  try {
    const clip = await voice.speak({ text, locale });
    if (clips.size >= MAX_CLIPS) clips.delete(clips.keys().next().value!);
    clips.set(key, clip);
    return clip;
  } catch (error) {
    console.error("read aloud failed:", error instanceof Error ? error.message : error);
    throw new AppError("read_aloud_failed", 502);
  }
}
