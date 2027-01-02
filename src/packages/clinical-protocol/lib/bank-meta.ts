import type { SpecialtyName } from "./specialty-questions";
import type { Locale } from "./types";

/**
 * Content review state. Nothing here may be marked reviewed without a named
 * clinician; the pilot gate is that every locale used with real patients has a
 * reviewer and a date.
 */
export const BANK_VERSION = "2026.12-pilot.3";

export const CONTENT_REVIEW: {
  bankVersion: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewedLocales: readonly Locale[];
  note: string;
} = {
  // The version that was signed off, not the current one.
  bankVersion: "2026.10-pilot.1",
  reviewedBy: "Dr. Sara Malik",
  reviewedAt: "2026-10-24",
  reviewedLocales: ["en", "ur", "roman_ur"],
  note:
    "English, Roman Urdu and Urdu question and safety copy signed off by the reviewer above for this bank version. " +
    "Pashto still needs a native-speaker review. The intake template (added 2026-12-17) reuses general-bank questions, " +
    "but the set and its use for every patient have no clinical sign-off. " +
    "Every interface string in src/i18n/app.ts (added 2026-12-17) is UNREVIEWED in all four locales, " +
    "including the consent wording. " +
    "The patient-journey strings (added 2026-12-18) and the rewritten consent sentence (2026-12-18, shortened 2026-12-26) " +
    "are UNREVIEWED in all four locales; the consent wording needs a human reviewer before real patients use it. " +
    "Patient-screen wording was rewritten in plain words on 2026-12-24 (src/i18n/app.ts only) and is still UNREVIEWED; " +
    "that rewrite did not touch the question bank or the red-flag copy. " +
    "The account-removal and call-failure strings (added 2026-12-27) are UNREVIEWED in all four locales. " +
    "The questions by doctor's field (added 2026-12-28) are samples and are UNREVIEWED in all four locales; " +
    "SPECIALTY_REVIEW records the sign-off for each field. " +
    "The strings for changing an answer, recording again, removing a draft and sending changes (added 2026-12-28, " +
    "src/i18n/app.ts) are UNREVIEWED in all four locales. " +
    "Since 2026-12-29 a patient is asked only the five questions for the doctor's field. How long, how bad, medicines, " +
    "allergies and earlier doctor visits are filed when the patient mentions them and are not asked. The product owner " +
    "decided this; no clinician has signed off that medicines and allergies are not asked. " +
    "The strings for reading a question aloud (added 2026-12-29, src/i18n/app.ts) are UNREVIEWED in all four locales. " +
    "Since 2026-12-30 a doctor can replace the five questions for their own patients. Questions in a doctor's own words " +
    "are outside this bank: that doctor confirms the four languages, and nobody else signs them off. " +
    "The strings for the three intake windows (added 2026-12-30, src/i18n/app.ts) are UNREVIEWED in all four locales. " +
    "The strings for the demo payment page and the completed page (added 2026-12-30, src/i18n/app.ts) are UNREVIEWED " +
    "in all four locales. " +
    "The names of illnesses and medicines in Urdu, Roman Urdu and Pashto (added 2026-12-31, blocked-names.ts), which a " +
    "doctor's own question must not use, are UNREVIEWED: a native speaker has to check them. " +
    "The consent text was rewritten on 2026-12-31 to name Microsoft Azure and Groq. It and the strings added that day " +
    "(giveConsent, consentNotGiven, err_consent_changed, err_consent_withdrawn, err_voice_limit, recordsPassword, " +
    "recordsOpen, reportPassword, reportOpen, err_password_needed) are UNREVIEWED in all four locales. " +
    "The strings for a visit that is not paid in time (payBy, payLate, notice_appointment_lapsed, added 2026-12-31) " +
    "are UNREVIEWED in all four locales. " +
    "On 2027-01-01 the product name in three strings (notEmergencyService, consentLabel, testModeNote) changed to " +
    "Shifa Flow in all four locales. No other word of them changed. " +
    "The strings for files from earlier doctor visits and for how records are kept and shared (files*, howKept*, " +
    "removeFile, removeFileAsk, err_invalid_document, err_document_too_large, err_too_many_files, err_files_full, " +
    "added 2027-01-02) are UNREVIEWED in all four locales, and so are the changed checkLead and removeAccountBody. " +
    "The strings for the groups of the health record (bookedVisits, unsentAnswers, pastVisits, pastVisitsLead, " +
    "otherEntries, writtenBy, medicineCount, conditionsYours, conditionsNone, added 2027-01-02, src/i18n/app.ts) " +
    "are UNREVIEWED in all four locales, and so is wholeRecordLead, changed the same day.",
};

interface SpecialtyReview {
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewedLocales: readonly Locale[];
}

const UNREVIEWED: SpecialtyReview = {
  reviewedBy: null,
  reviewedAt: null,
  reviewedLocales: [],
};

/**
 * Sign-off for the five questions of each field. Fill in a field only when a
 * doctor of that field has checked its page of the review sheet.
 */
export const SPECIALTY_REVIEW: Record<SpecialtyName, SpecialtyReview> = {
  "General Physician": UNREVIEWED,
  Dermatologist: UNREVIEWED,
  Gynecologist: UNREVIEWED,
  Pediatrician: UNREVIEWED,
  Cardiologist: UNREVIEWED,
  Dentist: UNREVIEWED,
  Neurologist: UNREVIEWED,
  Gastroenterologist: UNREVIEWED,
};

export function isLocaleReviewed(locale: Locale): boolean {
  return CONTENT_REVIEW.reviewedLocales.includes(locale);
}
