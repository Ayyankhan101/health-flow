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
  note: "English, Roman Urdu and Urdu signed off by the reviewer above for this bank version. Pashto still needs a native-speaker review before the Pashto voice flag is enabled. Unreviewed additions (marked UNREVIEWED on the sheet): the voice-gate, stop-interview and patient status strings added 2026-10-25, the patient first-run intro strings (introSteps, introNext, introSkip, introDone, introOpen) added the same day, and the patient account strings (authLoginTitle, authSignupTitle, authVerifyTitle, authNameLabel, authEmailLabel, authPasswordLabel, authPasswordHint, authSignInLabel, authSignUpLabel, authVerifyLabel, authResendLabel, authResendSent, authHaveAccount, authNeedAccount, authCodeSent, authVerified, errNameRequired, errWeakPassword, errEmailTaken, errInvalidCredentials, errNotVerified, errInvalidCode, errNetwork, dashTitle, dashSubtitle, dashSignOut) added 2026-11-19, the doctor directory strings (dirTitle, dirEmpty) added the same day, and the booking strings (bookTitle, bookDoctorLabel, bookTimeLabel, bookSubmitLabel, bookSuccess, apptsTitle, apptsEmpty, errDoctorUnavailable, errInvalidTime) added 2026-11-20, and the AI-draft strings (draftStartLabel, draftContinueLabel, draftReadyLabel, draftClosedLabel, draftTypeLabel, errAppointmentNotFound, errDraftFinished, backToDashboard) added 2026-11-21, and the payment strings (payLabel, payContinueLabel, paidLabel, payCheckoutTitle, payFeeLabel, payDemoNote, errDraftNotReady, errAlreadyPaid, errPaymentNotFound, errPaymentFailed) added the same day, the meeting strings (meetJoinLabel, meetPendingNote) added 2026-11-22, and the report-view strings (repBackLabel, repTitle, repViewLabel, repItemCount, repVerified, repUnverified, repNotProvided, repMissingNote, repTranscriptLabel, repTranscriptEmpty, repRedFlagNote) added the same day, and the voice-clip strings (voiceTranscribing, voiceTranscribeFailed, voiceDetected, langEng, langUrd, langPus) added the same day, and the password-visibility strings (authShowPassword, authHidePassword) and the interview re-ask hint (retryHint) added 2026-11-25, and the reworded meeting waiting note (meetPendingNote, now: the doctor opens the meeting) 2026-11-25, and the appointment-progress and meeting-panel strings (meetWaitTitle, meetOpenTitle, meetOpenNote, stepsLabel, stepBooked, stepInterview, stepPayment, stepMeeting, stepStateDone, stepStateCurrent, stepStateUnavailable) added the same day, and the interview waiting line (sendingNext) added 2026-11-26, and the failure-screen strings (emergencyLabel, urgentLabel, entryTitle, entryBody, entryCodeLabel, entryCodePlaceholder, entryOpen, entryBadCode) and the single-tap consent strings (agreeStart, agreeSpeak, consentDetails) and the choice-question typing fallback (answerOther) and the in-page stop confirmation (stopYes, stopNo) and the WhatsApp invitation text (inviteMessage) and the call button (callClinic) added 2026-11-26 — they carry no sign-off until the reviewer approves them. The Go back button label (back) was added on 2026-11-27 in all four locales. The finished-screen title (completedTitle) was reworded on 2026-11-27 to say the patient is done instead of that a report is ready. The patient footer tagline (footer) was translated into Roman Urdu, Urdu and Pashto on 2026-11-27; it had been English in every locale.",
};

export function isLocaleReviewed(locale: Locale): boolean {
  return CONTENT_REVIEW.reviewedLocales.includes(locale);
}
