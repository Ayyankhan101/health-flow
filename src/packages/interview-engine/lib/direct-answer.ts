import {
  getSlot,
  normalizeText,
  type ExtractionResult,
  type Locale,
  type QuestionDefinition,
} from "@/packages/clinical-protocol";

/**
 * An answer the patient gave by tapping a button needs no model to read: it is
 * exactly one of the choices (or a number on the 0-10 scale). Returns null for
 * anything else, so a typed or spoken sentence still goes through extraction.
 * The red-flag check runs on the text before this, as it does for every turn.
 */
export function directAnswer(
  question: QuestionDefinition,
  text: string,
  locale: Locale,
): ExtractionResult | null {
  const spoken = normalizeText(text);
  if (spoken.length === 0) return null;

  for (const choice of question.choices ?? []) {
    if (spoken === normalizeText(choice.label[locale]) || spoken === normalizeText(choice.value)) {
      return {
        intent: "answer",
        updates: [{ slot: question.slot, value: choice.value, quote: text.trim() }],
      };
    }
  }

  if (getSlot(question.slot)?.kind === "scale" && /^\d{1,2}$/.test(spoken)) {
    const value = Number.parseInt(spoken, 10);
    if (value >= 0 && value <= 10) {
      return {
        intent: "answer",
        updates: [{ slot: question.slot, value: String(value), quote: text.trim() }],
      };
    }
  }

  return null;
}
