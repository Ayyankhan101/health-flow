import {
  LOCALES,
  findUnsafeContent,
  namesBlocked,
  questionFault,
  type Locale,
  type QuestionFault,
} from "@/packages/clinical-protocol";

const FAULT_CODES: Record<QuestionFault, string> = {
  missing: "question_language_missing",
  line_break: "question_line_break",
  too_long: "question_too_long",
  letters: "question_wrong_letters",
};

/** The error code for a doctor's own question in one language, or null when it is right. */
export function textProblem(value: unknown, locale: Locale): string | null {
  const text = typeof value === "string" ? value : "";
  const fault = questionFault(text, locale);
  if (fault) return FAULT_CODES[fault];
  return findUnsafeContent(text) || namesBlocked(text, locale)
    ? "question_names_illness"
    : null;
}

/** The same for all four languages. The page asks before it saves, the server always. */
export function questionProblem(
  text: Partial<Record<Locale, unknown>>,
): { locale: Locale; code: string } | null {
  for (const locale of LOCALES) {
    const code = textProblem(text[locale], locale);
    if (code) return { locale, code };
  }
  return null;
}
