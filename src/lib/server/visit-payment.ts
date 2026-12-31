import type { AppointmentStatus } from "@/db/schema";
import { awaitsPayment, PAY_WITHIN_MS } from "@/packages/payments";

/** When the booked time is over. The doctor can mark the visit missed from here on. */
export const visitEndsAt = (row: { startsAt: Date; durationMinutes: number }) =>
  new Date(row.startsAt.getTime() + row.durationMinutes * 60_000);

/** What the patient's pages say about a fee that is not paid; the server decides again. */
export function paymentOptions(
  row: {
    status: AppointmentStatus;
    startsAt: Date;
    durationMinutes: number;
    paymentDue: boolean;
    paidAt: Date | null;
    createdAt: Date;
  },
  now: Date,
) {
  const canPay =
    row.status === "confirmed" && awaitsPayment(row) && now < visitEndsAt(row);
  const keptUntil = new Date(row.createdAt.getTime() + PAY_WITHIN_MS);
  return {
    canPay,
    /** Nobody books a time that has begun, so one that is so near is not lost. */
    payBy: canPay && now < keptUntil && keptUntil < row.startsAt ? keptUntil : null,
    lapsed: canPay && now >= keptUntil && now < row.startsAt,
  };
}
