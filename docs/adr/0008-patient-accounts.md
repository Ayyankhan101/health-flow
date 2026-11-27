# Patients sign in with their own account

Status: accepted

Supersedes [ADR-0003](./0003-tokenised-patient-access.md). Switched off for the pilot by [ADR-0009](./0009-pilot-without-patient-accounts.md).

The patient dashboard — sign in, doctor directory, booking, AI draft of the problem, payment, meeting — requires an identity that spans visits, so patients now have accounts. Signup collects name, e-mail and password; the address must be verified with a six-digit code (10-minute expiry, five attempts, one live code at a time) before the first sign-in. Accounts are created per patient, not per clinic: `patient_account` is a standalone login identity, and the clinic-scoped `patient` row links to it through a nullable `patient.account_id`, because `patient.clinic_id` is NOT NULL and one person may book at several clinics. A `patient` row is only created when a booking claims one.

Sessions mirror the doctor design (ADR-0006): rows in Postgres keyed by a SHA-256 hash of a random 32-byte cookie value, 12-hour expiry, rotation at half-life, scrypt password hashing — but on a separate cookie, `hf_patient_session`, so a doctor browser and a patient browser never share authentication state. E-mail delivery goes through the `notify` package entry point with a fake sender in development, like LLM and speech.

The invitation flow from ADR-0003 continues to exist unchanged: an interview is still reached through a single-use token with no login, and the consent invariant (no utterance without a consent record) is untouched.

Demo switch: while no real e-mail sender exists, `PATIENT_EMAIL_VERIFICATION=off` verifies an account at signup and signs the patient in, with an audit event recording the skip. The default is verification required.

## Consequences

Patient-facing strings for the new screens exist in all four locales but are marked unreviewed in `bank-meta.ts` until a named reviewer signs them off. The team owns e-mail delivery when a real sender replaces the fake one. Account enumeration is deliberately accepted at signup (the "e-mail already exists" error) and rejected everywhere else: login returns one error for unknown e-mail and wrong password, and resend always reports success.
