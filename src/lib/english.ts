import type { ReportContent, ReportEntry } from "@/lib/server/reports";
import { hasUrduLetters, type Locale } from "@/packages/clinical-protocol";

/** The patient's texts and their English, made by a computer. */
export type English = Record<string, string>;

/**
 * Whether a doctor may be unable to read what the patient wrote. Roman Urdu cannot be
 * told from English by its letters, so there the language of the intake decides.
 */
export function needsEnglish(text: string, locale: Locale): boolean {
  return hasUrduLetters(text) || (locale !== "en" && /\p{L}/u.test(text));
}

/** The same for a line. What the AI or a doctor wrote is in English already. */
export function lineNeedsEnglish(item: ReportEntry, locale: Locale): boolean {
  if (!item.value || item.by === "doctor") return false;
  const own =
    item.by === "patient" ||
    item.value.trim().toLowerCase() === item.quote?.trim().toLowerCase();
  return own ? needsEnglish(item.value, locale) : hasUrduLetters(item.value);
}

/** Every text of a report that a doctor needs in English, the full words first. */
export function textsForEnglish({ originalWords, items, locale }: ReportContent): string[] {
  return [
    ...new Set([
      ...originalWords.filter((text) => needsEnglish(text, locale)),
      ...items.filter((item) => lineNeedsEnglish(item, locale)).map((item) => item.value!),
    ]),
  ];
}
