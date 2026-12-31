import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, payment } from "@/db/schema";
import {
  awaitsPayment,
  consultationFee,
  createPaymentProvider,
  type PaymentProvider,
} from "@/packages/payments";
import { holdPatient } from "./accounts";
import { findAppointment } from "./appointments";
import { appendAuditTx } from "./audit";
import { AppError } from "./errors";
import { notify } from "./notifications";
import { visitEndsAt } from "./visit-payment";

export interface Checkout {
  reference: string;
  amountMinor: number;
  currency: string;
}

/** The patient's own appointment, or not found: a stranger learns nothing. */
async function ownAppointment(patientId: string, appointmentId: string) {
  const row = await findAppointment(appointmentId);
  if (row.patientId !== patientId) throw new AppError("not_found", 404);
  return row;
}

/**
 * Opens the checkout for a visit. It does not wait for a symptom report: a report is
 * optional and closes shortly before the call, and an unpaid visit cannot be joined.
 * Asking again returns the same checkout instead of minting another.
 */
export async function startPayment(
  patientId: string,
  appointmentId: string,
  provider?: PaymentProvider,
  now: Date = new Date(),
): Promise<Checkout> {
  const row = await ownAppointment(patientId, appointmentId);

  return db.transaction(async (tx) => {
    // Two taps on Pay wait here, and the second reads the first one's checkout. So does a
    // tap at the moment when the visit is cancelled, moved or paid for in another tab.
    const [visit] = await tx
      .select()
      .from(appointment)
      .where(eq(appointment.id, row.id))
      .for("update");
    if (!visit) throw new AppError("not_found", 404);
    if (visit.status !== "confirmed") throw new AppError("not_confirmed", 409);
    if (visit.paidAt) throw new AppError("already_paid", 409);
    // Nothing is owed, which is every visit while payment is off.
    if (!awaitsPayment(visit)) throw new AppError("payment_not_found", 404);
    // The page may have been left open. From here on the doctor can mark it missed.
    if (now >= visitEndsAt(visit)) throw new AppError("call_over", 409);

    const [existing] = await tx
      .select()
      .from(payment)
      .where(eq(payment.appointmentId, row.id));
    if (existing) {
      return {
        reference: existing.providerReference,
        amountMinor: existing.amountMinor,
        currency: existing.currency,
      };
    }

    const fee = consultationFee();
    const from = provider ?? createPaymentProvider();
    const checkout = await from.createCheckout(fee);
    const [created] = await tx
      .insert(payment)
      .values({
        appointmentId: row.id,
        amountMinor: fee.amountMinor,
        currency: fee.currency,
        provider: from.name,
        providerReference: checkout.reference,
      })
      .returning({ id: payment.id });
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: "payment.started",
      subjectType: "payment",
      subjectId: created!.id,
      metadata: { appointmentId: row.id, amountMinor: fee.amountMinor },
    });
    return { reference: checkout.reference, ...fee };
  });
}

/**
 * Asks the provider whether the checkout settled. Only a settled payment marks the
 * visit paid, which is what opens the report to the doctor. A visit that is gone by then,
 * because another patient took its time or somebody cancelled it, is not marked: the
 * payment stays on record as settled, for giving the money back.
 */
export async function confirmPayment(
  patientId: string,
  reference: string,
  provider: PaymentProvider = createPaymentProvider(),
): Promise<void> {
  const [owned] = await db
    .select({
      id: payment.id,
      status: payment.status,
      appointmentId: payment.appointmentId,
      doctorId: appointment.doctorId,
    })
    .from(payment)
    .innerJoin(appointment, eq(appointment.id, payment.appointmentId))
    .where(
      and(eq(payment.providerReference, reference), eq(appointment.patientId, patientId)),
    );
  if (!owned) throw new AppError("payment_not_found", 404);
  if (owned.status === "succeeded") return assertPaid(owned.appointmentId);

  const outcome = await provider.confirm(reference);
  const succeeded = outcome === "succeeded";

  await db.transaction(async (tx) => {
    await holdPatient(tx, patientId);
    // Only the update that flips the row writes the events, so racing confirms settle once.
    const flipped = await tx
      .update(payment)
      .set({ status: succeeded ? "succeeded" : "failed", settledAt: new Date() })
      .where(and(eq(payment.id, owned.id), ne(payment.status, "succeeded")))
      .returning({ id: payment.id });
    if (!flipped[0]) return;

    if (succeeded) {
      const paid = await tx
        .update(appointment)
        .set({ paidAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(appointment.id, owned.appointmentId),
            eq(appointment.status, "confirmed"),
          ),
        )
        .returning({ id: appointment.id });
      if (paid[0]) {
        await notify(tx, {
          userId: owned.doctorId,
          kind: "appointment_paid",
          appointmentId: owned.appointmentId,
        });
      }
    }
    await appendAuditTx(tx, {
      actorType: "patient",
      actorId: patientId,
      action: succeeded ? "payment.succeeded" : "payment.failed",
      subjectType: "payment",
      subjectId: owned.id,
      metadata: { appointmentId: owned.appointmentId, outcome },
    });
  });

  if (!succeeded) throw new AppError("payment_failed", 402);
  await assertPaid(owned.appointmentId);
}

async function assertPaid(appointmentId: string): Promise<void> {
  const { paidAt } = await findAppointment(appointmentId);
  if (!paidAt) throw new AppError("not_confirmed", 409);
}

/**
 * The simulated pay button: opens the checkout and settles it in one step. A real
 * gateway sends the patient to its page and calls `confirmPayment` when they return.
 */
export async function payForVisit(
  patientId: string,
  appointmentId: string,
  provider?: PaymentProvider,
  now: Date = new Date(),
): Promise<void> {
  const { reference } = await startPayment(patientId, appointmentId, provider, now);
  await confirmPayment(patientId, reference, provider);
}
