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
  reviewedBy: "Dr. Ayesha Khan",
  reviewedAt: "2026-10-24",
  reviewedLocales: ["en", "ur", "roman_ur"],
  note: "English, Roman Urdu and Urdu signed off by the reviewer above for this bank version. Pashto still needs a native-speaker review before the Pashto voice flag is enabled. Unreviewed additions (marked UNREVIEWED on the sheet): the voice-gate, stop-interview and patient status strings added 2026-10-25, the patient first-run intro strings (introSteps, introNext, introSkip, introDone, introOpen) added the same day, and the patient account strings (authLoginTitle, authSignupTitle, authVerifyTitle, authNameLabel, authEmailLabel, authPasswordLabel, authPasswordHint, authSignInLabel, authSignUpLabel, authVerifyLabel, authResendLabel, authResendSent, authHaveAccount, authNeedAccount, authCodeSent, authVerified, errNameRequired, errWeakPassword, errEmailTaken, errInvalidCredentials, errNotVerified, errInvalidCode, errNetwork, dashTitle, dashSubtitle, dashSignOut) added 2026-11-19, the doctor directory strings (dirTitle, dirEmpty) added the same day, and the booking strings (bookTitle, bookDoctorLabel, bookTimeLabel, bookSubmitLabel, bookSuccess, apptsTitle, apptsEmpty, errDoctorUnavailable, errInvalidTime) added 2026-11-20 — they carry no sign-off until the reviewer approves them.",
};

export function isLocaleReviewed(locale: Locale): boolean {
  return CONTENT_REVIEW.reviewedLocales.includes(locale);
}