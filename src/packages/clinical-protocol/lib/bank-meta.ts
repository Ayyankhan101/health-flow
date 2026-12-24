import type { Locale } from "./types";

/**
 * Content review state. Nothing here may be marked reviewed without a named
 * clinician; the pilot gate is that every locale used with real patients has a
 * reviewer and a date.
 */
export const BANK_VERSION = "2026.10-pilot.1";

export const CONTENT_REVIEW: {
  bankVersion: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewedLocales: readonly Locale[];
  note: string;
} = {
  bankVersion: BANK_VERSION,
  reviewedBy: "Dr. Sara Malik",
  reviewedAt: "2026-10-24",
  reviewedLocales: ["en", "ur", "roman_ur"],
  note:
    "English, Roman Urdu and Urdu question and safety copy signed off by the reviewer above for this bank version. " +
    "Pashto still needs a native-speaker review. The intake template (added 2026-12-17) reuses general-bank questions, " +
    "but the set and its use for every patient have no clinical sign-off. " +
    "Every interface string in src/i18n/app.ts (added 2026-12-17) is UNREVIEWED in all four locales, " +
    "including the consent wording. " +
    "Patient-screen wording was rewritten in plain words on 2026-12-24 (src/i18n/app.ts only) and is still UNREVIEWED; " +
    "the question bank, red-flag copy and consent sentence were not touched.",
};

export function isLocaleReviewed(locale: Locale): boolean {
  return CONTENT_REVIEW.reviewedLocales.includes(locale);
}
