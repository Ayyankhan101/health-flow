# 0011. The patient journey: verified contact, book first, pay, lifelong log

Date: 2026-12-18. Amends 0010 (verification and prepayment).

## Decision

The flow is: register, confirm the contact with a 6-digit code, see the specialists, book a time, describe the symptoms (the AI draft), check the draft, pay, and only then does the doctor receive it.

- **Verification.** A patient confirms the e-mail address or mobile number they registered with before booking or starting an intake. Doctors and admins are not asked (a doctor is approved by an admin). Accounts that existed before migration 0013 are treated as confirmed. While testing, the code is shown on screen (`VERIFICATION_DELIVERY=screen`); a real e-mail or SMS sender replaces that without changing the flow. Codes are stored hashed, expire after 15 minutes and allow five wrong tries.
- **Book first.** Booking no longer needs a report. After booking, the intake is attached to that visit. A report the patient already submitted stays on its visit.
- **Payment gate.** The doctor sees nothing of a visit's content until it is paid: the report, the review, the call, the finish action and the patient's log all refuse with `payment_required`. Payment goes through a provider interface (`src/packages/payments`); only the simulated provider exists, and one fee (`CONSULTATION_FEE_MINOR`, `PAYMENT_CURRENCY`) applies to every doctor. A booking holds its slot even if never paid.
- **Three blocks.** The draft is shown as (1) the patient's own words, (2) the key points they reported, (3) those points by section with the words each came from. Blocks 2 and 3 only arrange what the patient said; no new text is generated, so nothing can name a condition, a medicine or a treatment.
- **Lifelong log.** The health record becomes a log that starts when the account is created and holds every submitted symptom report and every visit with its doctor, assessment, note and prescription. A doctor reads it only while holding a paid, live or finished visit with that patient, and every read is audited. Earlier doctors' entries are shown while the patient's consent stands; once withdrawn the doctor sees only their own visits.
- **Consent.** The consent text now says that earlier records are shown to later doctors, so `CONSENT_VERSION` moved to `mvp-2026-12-18` and everyone is asked again.

## Consequences

- A code shown on screen proves nothing about owning the contact. Do not use it for password reset or outside messaging until a sender exists.
- An unpaid booking blocks its slot. Add an expiry before real use.
- "Illness" in the log is the doctor's own assessment text. The AI never supplies it.
