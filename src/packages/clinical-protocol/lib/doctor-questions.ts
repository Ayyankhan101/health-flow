import { hasUrduLetters } from "./script";
import { COMMON_TEMPLATE, allTemplates, intakeTemplateFor } from "./templates";
import type {
  Locale,
  OwnSlotKey,
  QuestionDefinition,
  SlotKey,
  TemplateDefinition,
} from "./types";

export const MAX_DOCTOR_QUESTIONS = 5;
export const MAX_QUESTION_LENGTH = 200;

export type QuestionFault = "missing" | "line_break" | "too_long" | "letters";

/**
 * What is wrong with a question in a doctor's own words, in one language. The text is
 * shown, read aloud and given to the AI service, so it is one short line.
 */
export function questionFault(text: string, locale: Locale): QuestionFault | null {
  const said = text.trim();
  if (!/\p{L}/u.test(said)) return "missing";
  if (/[\p{Cc}\u2028\u2029]/u.test(said)) return "line_break";
  if (said.length > MAX_QUESTION_LENGTH) return "too_long";
  const urduLetters = locale === "ur" || locale === "ps";
  return hasUrduLetters(said) === urduLetters ? null : "letters";
}

/**
 * One question of a doctor's own list. A ready one is kept by its key only, so a later
 * correction of its translation reaches the doctor. One in the doctor's own words
 * carries them.
 */
export type DoctorQuestion =
  { key: SlotKey; text?: undefined } | { key: OwnSlotKey; text: Record<Locale, string> };

export interface ReadyQuestion {
  key: SlotKey;
  text: Record<Locale, string>;
}

/** The common questions a doctor can pick. The main problem is always asked first. */
const COMMON_READY: readonly SlotKey[] = [
  "duration",
  "severity",
  "current_medicines",
  "allergies",
  "prior_consultation",
  "past_conditions",
  "associated_symptoms",
];

/** Every ready question of every field, also those no longer asked. */
const READY = new Map<string, QuestionDefinition>(
  allTemplates()
    .filter((template) => template.specialty || template === COMMON_TEMPLATE)
    .flatMap((template) => template.questions)
    .filter((question) => question.slot !== "chief_complaint")
    .map((question) => [question.slot, question]),
);

const pick = (slots: readonly SlotKey[]): ReadyQuestion[] =>
  slots.flatMap((slot) => {
    const question = READY.get(slot);
    return question ? [{ key: slot, text: question.text }] : [];
  });

/** What a doctor of this field asks before they change anything. */
export const standardQuestions = (specialty: string | null): ReadyQuestion[] =>
  pick(intakeTemplateFor(specialty).completionSlots);

/** What a doctor of this field can pick from without writing anything. */
export const readyQuestions = (specialty: string | null): ReadyQuestion[] =>
  pick([...new Set([...intakeTemplateFor(specialty).completionSlots, ...COMMON_READY])]);

/**
 * The questions for the patients of one doctor: the field's list with the doctor's own
 * in place of the field's five. What the doctor left out is neither asked nor listed as
 * missing. The common lines stay, for what the patient mentions; one that the doctor
 * picked is asked and stands in the list once.
 */
export function doctorTemplate(
  base: TemplateDefinition,
  own: readonly DoctorQuestion[] | null,
): TemplateDefinition {
  const picked = (own ?? []).flatMap((entry, index): QuestionDefinition[] => {
    const priority = 200 + index;
    if (entry.text) {
      return [
        {
          id: `intake.${entry.key}`,
          slot: entry.key,
          priority,
          required: false,
          text: entry.text,
        },
      ];
    }
    const ready = READY.get(entry.key);
    return ready ? [{ ...ready, priority }] : [];
  });
  // Retired ones stay known, for a draft that was waiting on one.
  const asked = picked.filter((question) => !question.retired);
  if (asked.length === 0) return base;
  const slots = new Set(picked.map((question) => question.slot));
  return {
    ...base,
    completionSlots: ["chief_complaint", ...asked.map((question) => question.slot)],
    questions: [
      ...COMMON_TEMPLATE.questions.filter((question) => !slots.has(question.slot)),
      ...picked,
    ],
  };
}
