import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { doctorProfile, doctorQuestionSet } from "@/db/schema";
import { fingerprint } from "@/lib/crypto";
import { questionProblem, textProblem } from "@/lib/question-problem";
import {
  LOCALES,
  MAX_DOCTOR_QUESTIONS,
  OWN_SLOTS,
  doctorTemplate,
  getTemplate,
  intakeTemplateFor,
  isLocale,
  readyQuestions,
  wordsOnly,
  type DoctorQuestion,
  type Locale,
  type ReadyQuestion,
  type TemplateDefinition,
} from "@/packages/clinical-protocol";
import { createQuestionTranslator, type QuestionTranslator } from "@/packages/llm";
import { appendAuditTx } from "./audit";
import { assertApprovedDoctor } from "./doctors";
import { AppError } from "./errors";
import { consumeRateLimit } from "./rate-limit";

const DAY_SECONDS = 24 * 60 * 60;

/** The doctor's own list, or null when they ask the standard questions of their field. */
export async function questionSetOf(doctorId: string): Promise<DoctorQuestion[] | null> {
  const [row] = await db
    .select({ questions: doctorQuestionSet.questions })
    .from(doctorQuestionSet)
    .where(eq(doctorQuestionSet.doctorId, doctorId));
  return row?.questions ?? null;
}

/**
 * The questions of one intake. Everything that reads an intake goes through here: with
 * `getTemplate` alone, a doctor's own questions would be missing from it.
 */
export function templateOfSubmission(submission: {
  templateId: string;
  questions: DoctorQuestion[] | null;
}): TemplateDefinition {
  return doctorTemplate(getTemplate(submission.templateId)!, submission.questions);
}

export interface DoctorQuestions {
  /** False while the doctor asks the standard questions of their field. */
  own: boolean;
  questions: ReadyQuestion[];
  /** What the doctor can add without writing anything. */
  ready: ReadyQuestion[];
  /** Whether the AI can fill in the other languages here. */
  canTranslate: boolean;
}

async function specialtyOf(doctorId: string): Promise<string> {
  const [row] = await db
    .select({ specialty: doctorProfile.specialty })
    .from(doctorProfile)
    .where(eq(doctorProfile.userId, doctorId));
  if (!row) throw new AppError("not_found", 404);
  return row.specialty;
}

/** What the patients of this doctor are asked now, as the doctor sees it. */
export async function doctorQuestions(doctorId: string): Promise<DoctorQuestions> {
  const specialty = await specialtyOf(doctorId);
  const base = intakeTemplateFor(specialty);
  const template = doctorTemplate(base, await questionSetOf(doctorId));
  return {
    own: template !== base,
    questions: template.completionSlots
      .filter((slot) => slot !== "chief_complaint")
      .map((slot) => ({
        key: slot,
        text: template.questions.find((question) => question.slot === slot)!.text,
      })),
    ready: readyQuestions(specialty),
    canTranslate: createQuestionTranslator() !== null,
  };
}

/** One question in the doctor's own words, in all four languages. */
function ownText(given: object): Record<Locale, string> {
  const problem = questionProblem(given);
  if (problem) throw new AppError(problem.code);
  const text = given as Record<Locale, string>;
  return {
    en: text.en.trim(),
    ur: text.ur.trim(),
    roman_ur: text.roman_ur.trim(),
    ps: text.ps.trim(),
  };
}

/** Checks what the browser sent. An own question gets its number here, by its place. */
function parseList(list: unknown, ready: ReadyQuestion[]): DoctorQuestion[] {
  if (!Array.isArray(list) || list.length === 0) throw new AppError("no_questions");
  if (list.length > MAX_DOCTOR_QUESTIONS) throw new AppError("too_many_questions");
  let own = 0;
  const seen = new Set<string>();
  return list.map((entry: { key?: unknown; text?: unknown } | null): DoctorQuestion => {
    const text = entry?.text;
    const known = ready.find((question) => question.key === entry?.key);
    if (!known && !(text && typeof text === "object")) {
      throw new AppError("unknown_question");
    }
    const question: DoctorQuestion =
      text && typeof text === "object"
        ? { key: OWN_SLOTS[own++]!, text: ownText(text) }
        : { key: known!.key };
    const words = question.text ?? known!.text;
    for (const locale of LOCALES) {
      const same = `${locale}: ${wordsOnly(words[locale])}`;
      if (seen.has(same)) throw new AppError("question_twice");
      seen.add(same);
    }
    return question;
  });
}

/** The languages the AI filled in and the doctor left as they were, as the page says. */
function translatedIn(list: unknown): Locale[] {
  const named = (list as { translated?: unknown }[]).flatMap(
    (entry) => entry.translated ?? [],
  );
  return LOCALES.filter((locale) => named.includes(locale));
}

/** Replaces the doctor's list. Intakes that have begun keep the one they began with. */
export async function saveQuestions(doctorId: string, list: unknown): Promise<void> {
  await assertApprovedDoctor(db, doctorId);
  const questions = parseList(list, readyQuestions(await specialtyOf(doctorId)));
  const own = questions.filter((question) => question.text).length;
  await db.transaction(async (tx) => {
    await assertApprovedDoctor(tx, doctorId);
    const updatedAt = new Date();
    await tx
      .insert(doctorQuestionSet)
      .values({ doctorId, questions, updatedAt })
      .onConflictDoUpdate({
        target: doctorQuestionSet.doctorId,
        set: { questions, updatedAt },
      });
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "doctor.questions_updated",
      subjectType: "user_account",
      subjectId: doctorId,
      metadata: {
        own,
        ready: questions.length - own,
        translated: translatedIn(list),
        sha256: fingerprint(JSON.stringify(questions)),
      },
    });
  });
}

/** Back to the standard questions of the field. */
export async function resetQuestions(doctorId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await assertApprovedDoctor(tx, doctorId);
    const removed = await tx
      .delete(doctorQuestionSet)
      .where(eq(doctorQuestionSet.doctorId, doctorId))
      .returning({ doctorId: doctorQuestionSet.doctorId });
    if (removed.length === 0) return;
    await appendAuditTx(tx, {
      actorType: "doctor",
      actorId: doctorId,
      action: "doctor.questions_updated",
      subjectType: "user_account",
      subjectId: doctorId,
      metadata: { standard: true },
    });
  });
}

/**
 * One question of the doctor in all four languages, for them to check. Nothing is saved.
 * The service has a small allowance a day that patients need too, hence both limits, and
 * every refusal that needs no service comes first.
 */
export async function translateQuestion(
  doctorId: string,
  input: { text: string; from: string },
  translator: QuestionTranslator | null = createQuestionTranslator(),
): Promise<{ text: Record<Locale, string> }> {
  await assertApprovedDoctor(db, doctorId);
  const { from } = input;
  if (!isLocale(from)) throw new AppError("invalid_locale");
  const text = input.text.trim();
  const problem = textProblem(text, from);
  if (problem) throw new AppError(problem);
  if (!translator) throw new AppError("translation_failed", 503);
  const allowed =
    (await consumeRateLimit(`question:${doctorId}`, 10, DAY_SECONDS)).allowed &&
    (await consumeRateLimit("question:all", 20, DAY_SECONDS)).allowed;
  if (!allowed) throw new AppError("no_translations_left", 429);

  const made = await translator.translate({ text, from }).catch((error: unknown) => {
    console.error(
      "question translation failed",
      error instanceof Error ? error.message.slice(0, 80) : "unknown",
    );
    throw new AppError("translation_failed", 502);
  });
  if (made.names) throw new AppError("question_names_illness");
  const added = questionProblem(made.text);
  if (added) throw new AppError(added.code);
  return { text: made.text };
}
