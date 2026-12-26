import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, payment, symptomSubmission } from "@/db/schema";
import {
  awaitsPayment,
  consultationFee,
  createPaymentProvider,
  type PaymentProvider,
} from "@/packages/payments";
import { findAppointment } from "./appointments";
import { appendAuditTx } from "./audit";
import { AppError } from "./errors";
import { notify } from "./notifications";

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
 * Opens the checkout for a visit. The report comes first: nothing can be paid for
 * until the patient has submitted what they want the doctor to receive. Asking
 * again returns the same checkout instead of minting another.
 */
export async function startPayment(
  patientId: string,
  appointmentId: string,
  provider?: PaymentProvider,
): Promise<Checkout> {
  const row = await ownAppointment(patientId, appointmentId);
  if (row.status !== "confirmed") throw new AppError("not_confirmed", 409);
  // Also a visit that owes nothing, which is every visit while payment is off.
  if (!awaitsPayment(row)) throw new AppError("already_paid", 409);

  const [submission] = row.submissionId
    ? await db
        .select({ status: symptomSubmission.status })
        .from(symptomSubmission)
        .where(eq(symptomSubmission.id, row.submissionId))
    : [];
  if (submission?.status !== "submitted") throw new AppError("draft_not_ready", 409);

  return db.transaction(async (tx) => {
    // Two taps on Pay wait here, and the second reads the first one's checkout.
    await tx
      .select({ id: appointment.id })
      .from(appointment)
      .where(eq(appointment.id, row.id))
      .for("update");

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
 * visit paid, which is what opens the report to the doctor.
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
  if (owned.status === "succeeded") return;

  const outcome = await provider.confirm(reference);
  const succeeded = outcome === "succeeded";

  await db.transaction(async (tx) => {
    // Only the update that flips the row writes the events, so racing confirms settle once.
    const flipped = await tx
      .update(payment)
      .set({ status: succeeded ? "succeeded" : "failed", settledAt: new Date() })
      .where(and(eq(payment.id, owned.id), ne(payment.status, "succeeded")))
      .returning({ id: payment.id });
    if (!flipped[0]) return;

    if (succeeded) {
      await tx
        .update(appointment)
        .set({ paidAt: new Date(), updatedAt: new Date() })
        .where(eq(appointment.id, owned.appointmentId));
      await notify(tx, {
        userId: owned.doctorId,
        kind: "appointment_paid",
        appointmentId: owned.appointmentId,
      });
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
}

/**
 * The simulated pay button: opens the checkout and settles it in one step. A real
 * gateway sends the patient to its page and calls `confirmPayment` when they return.
 */
export async function payForVisit(
  patientId: string,
  appointmentId: string,
  provider?: PaymentProvider,
): Promise<void> {
  const { reference } = await startPayment(patientId, appointmentId, provider);
  await confirmPayment(patientId, reference, provider);
}
