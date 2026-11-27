/**
 * Patient accounts (ADR-0008) are switched off for the pilot (ADR-0009): the
 * patient reaches an interview through a single-use link and nothing else.
 * Exact value `on`, like PATIENT_EMAIL_VERIFICATION, so a stray "true" or "1"
 * never exposes sign-up on a public host by accident.
 */
export function patientAccountsEnabled(): boolean {
  return process.env.PATIENT_ACCOUNTS === "on";
}
