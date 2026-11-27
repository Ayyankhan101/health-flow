# The pilot runs without patient accounts

Status: accepted

Amends [ADR-0008](./0008-patient-accounts.md); restores the access model of [ADR-0003](./0003-tokenised-patient-access.md) for the pilot.

The product goal is that a person who barely uses a smartphone can finish the intake alone. The patient account path from ADR-0008 works against it: e-mail, a 12-character password, a six-digit e-mail code, a forced second sign-in, a doctor list, a date picker and an interview-type choice, none of which is needed to answer the questions. Local booking services lead with a phone number and a call or message from a person, not with e-mail and passwords, and the pilot has no real e-mail sender yet.

For the pilot the patient reaches an interview through one single-use link that the clinic sends (a WhatsApp message prepared with one tap by clinic staff), and nothing else. The account code is kept, not deleted. It sits behind `PATIENT_ACCOUNTS`, which is off unless set to the exact value `on`:

- `/patient/*` and `/pay/*` answer 404, and every `/api/patient/*` route answers 404 before reading the request.
- The landing page and the clinic sign-in page stop linking to patient sign-in and sign-up, and an interview page no longer offers a way back to a patient dashboard.
- Interview invitations, consent and the audit rules are untouched: no utterance exists without a consent record.

## Consequences

Turning accounts back on is one environment variable, for example for a demo that shows booking and payment. The end-to-end suite starts its server with it on, so the account specs keep running. If accounts return as a real product, the sign-in should be a phone number with a WhatsApp or SMS code rather than e-mail and password; that is a separate decision and a separate ADR.
