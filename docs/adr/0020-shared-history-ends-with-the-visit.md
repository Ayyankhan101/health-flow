# 0020. The shared history ends with the visit

Date: 2026-12-30. Amends 0012 (the lifelong log, as a doctor sees it).

## Decision

- **A doctor sees the patient's visits with other doctors only for the length of their own appointment.** It starts with the booking (with the payment, when one is due) and stops when the appointment ends. Before, one finished visit kept every later visit with every other doctor open for good.
- **An appointment has ended** when the doctor completes it, when it is cancelled or marked as missed, or when its call has closed, 30 minutes after the planned end. The last case is there because a visit that nobody closes would otherwise stay open.
- **The doctor keeps their own visits.** The patient's report for a visit they completed, and their notes and prescription, stay readable to them, because they may have to correct them.
- **"Known conditions" in the patient's profile close at the same moment.** The patient goes on editing them, so a doctor with one old visit would otherwise read every later change. Name, date of birth and gender stay.
- **The patient's consent still comes first.** Without it, other doctors' visits stay closed during the appointment too.
- **Booking the same doctor again opens it again**, until that appointment ends.
- **One rule, in `sharesHistory` (`src/lib/server/records.ts`).** The history page, the "Patient history" button and "Translate to English" all use it.
- **Nothing changes for the patient.** They see their whole health record whenever they sign in, with or without consent and with or without a coming visit.

## Consequences

- A doctor who writes the notes more than 30 minutes after the planned end no longer has the other doctors' visits beside them.
- After the last coming visit of a demo patient, `doctor01` sees only their own visit with them. Book a new one before showing the whole record.
- What a doctor has already read cannot be taken back. Every opening of the history is in the audit log, with whether other doctors' visits were in it.
- The consent text needs no change for this: it says that earlier records are shown to a doctor the patient books, and this shows them for a shorter time.
