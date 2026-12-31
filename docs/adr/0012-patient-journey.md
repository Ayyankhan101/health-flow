# 0012. The patient journey: verified contact, book first, pay, lifelong log

Date: 2026-12-18, changed 2026-12-26 when it was merged. Amends 0010 (verification and prepayment). Amended by [0020](./0020-shared-history-ends-with-the-visit.md) (how long a doctor sees other doctors' visits) and [0021](./0021-consent-names-the-companies.md) (the consent text).

## Decision

The flow is: register, see the specialists, book a time, describe the symptoms (the AI draft), check the draft and send it to the doctor. Two more steps are built and are **off by default**: confirming the contact with a 6-digit code before booking, and paying before the doctor receives the report. Each has its own setting.

- **Verification (off unless `VERIFICATION_DELIVERY` is set).** A patient confirms the e-mail address or mobile number they registered with before booking or starting an intake. Doctors and admins are not asked (a doctor is approved by an admin). Accounts that existed before migration 0013 are treated as confirmed. People who register while it is off are asked once it is turned on. While testing, the code is shown on screen (`VERIFICATION_DELIVERY=screen`); a real e-mail or SMS sender replaces that without changing the flow. Codes are stored hashed, expire after 15 minutes and allow five wrong tries.
- **Book first.** Booking no longer needs a report. The report is attached to the visit when the patient sends it, never before, so a doctor cannot open answers the patient has not sent. A report the patient already submitted stays on its visit.
- **Payment gate (off unless `PAYMENT_PROVIDER` is set).** The doctor sees nothing of a visit's content until it is paid: the report, the review, the call, the finish action and the patient's log all refuse with `payment_required`. Payment goes through a provider interface (`src/packages/payments`); only the simulated provider exists, and one fee (`CONSULTATION_FEE_MINOR`, `PAYMENT_CURRENCY`) applies to every doctor. A booking holds its slot even if never paid. Only a visit booked while payment is on owes a fee (`appointment.payment_due`), so turning payment on never locks a visit that was already booked, and turning it off opens every visit. A visit finished while payment was off owes nothing afterwards. Sending the answers opens a payment page of its own, and paying ends on "Process completed" with the time of the call. The patient can pay before or without sending a report, because a report is optional and closes ten minutes before the call.
- **Three blocks.** The draft is shown as (1) the patient's own words, (2) the key points they reported, (3) those points by section with the words each came from. Blocks 2 and 3 only arrange what the patient said; no new text is generated, so nothing can name a condition, a medicine or a treatment.
- **Lifelong log.** The health record becomes one log that starts when the account is created and holds every intake and every visit, with the doctor, assessment, note and prescription of the completed ones. A doctor reads only the completed visits, only while holding a live or finished visit with that patient (a paid one when payment is due), and every read is audited. Earlier doctors' visits are shown while the patient's consent stands; without it the doctor sees only their own.
- **Consent.** The consent text now says that earlier records are shown to later doctors, so `CONSENT_VERSION` moved to `mvp-2026-12-26` and everyone is asked again. The text does not mention payment, so it holds with payment on or off.

## Consequences

- A code shown on screen proves nothing about owning the contact. Do not use it for password reset or outside messaging until a sender exists.
- An unpaid booking blocks its slot. Add an expiry before turning payment on for real use.
- "Illness" in the log is the doctor's own assessment text. The AI never supplies it.
