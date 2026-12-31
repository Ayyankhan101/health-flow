# 0022. An unpaid visit keeps its time for 15 minutes

Date: 2026-12-31. Amends [0012](./0012-patient-journey.md) (a booking held its time even if it was never paid).

## Decision

This applies only while `PAYMENT_PROVIDER` is set, and only to a visit that owes a fee.

- **A booking keeps its time for 15 minutes** (`PAY_WITHIN_MS`). The clock starts when the visit is booked. Moving the visit or sending the answers does not start it again. The patient's pages say until what time the visit is kept.
- **After that other patients can book the time, and the visit still stands.** It appears as free in the doctor list and in the time picker, but not in the picker of the patient whose visit is in it. The patient can still pay until somebody else takes it, and their pages warn them. Answering the questions often takes longer than 15 minutes, so a visit is not dropped just because the clock ran out.
- **The first other patient who books the time, or moves a visit into it, takes it.** The unpaid visit is cancelled in the same transaction, so there is no moment with two visits or with none. Its patient is told, and so is the doctor. The answers stay with the patient and can go to another visit. The audit entry `appointment.lapsed` names the old visit and not who took the time.
- **The doctor's own pages do not change.** A time with an unpaid visit still counts as booked there, and the doctor cannot remove it without cancelling the visit. A doctor who cancels it takes the time out as well, so somebody who books it in the same moment is refused with `slot_not_found`.
- **A visit cannot be paid once its time is over.** `startPayment` refuses with `call_over` from the planned end, the moment from which the doctor can mark the visit missed. Until then a patient who is late can pay and join. The doctor's page then stops saying that a payment may come, and offers to mark the visit missed.
- **A payment that settles after the visit is gone does not bring it back.** `confirmPayment` marks a visit paid only while it is confirmed. The payment stays on record as `succeeded`, and the patient sees that the visit is not confirmed.

## Not chosen

- **A job that cancels unpaid visits every few minutes.** It would drop visits that nobody else wants while the patient is still answering, and it is one more thing on the server that can stop without anybody noticing.
- **A setting for the 15 minutes.** Nobody has asked for another number. It is one constant.

## Consequences

- **A real payment company needs refunds first.** Paying and losing the time can cross: the money is then taken for a visit that is cancelled. Find those as payments with status `succeeded` whose visit has no `paid_at`. The simulated provider takes no money.
- Turning payment off keeps every time booked again, as before. Turning it on again opens the time of every older visit that still owes a fee, at once.
- The release that brings this does the same: visits left unpaid before it are open to others from that moment.
- One patient can hold a time for 15 minutes without paying, and again after cancelling. Limit that before real payments if it is misused.
