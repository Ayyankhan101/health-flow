import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  interviewSession,
  patient,
  payment,
  report as reportTable,
} from "@/db/schema";
import { consultationFee, createPaymentProvider } from "@/packages/payments";
import { appendAuditTx } from "./audit";
import type { CurrentPatient } from "./patient-auth";

/**
 * Errors are stable codes, not English sentences — the rule every patient
 * endpoint already follows; the client maps each code to localized copy
 * (paymentErrorCopy).
 */
export type PaymentError =
  | "appointment_not_found"
  | "draft_not_ready"
  | "already_paid"
  | "payment_not_found"
  | "payment_failed";

export type PaymentResult<T> = { ok: true } & T | { ok: false; error: PaymentError };

/** Confirming a checkout only succeeds or names the error that stopped it. */
export type ConfirmResult = { ok: true } | { ok: false; error: PaymentError };

export interface CheckoutView {
  amountMinor: number;
  currency: string;
  status: string;
}

function checkoutPath(reference: string): string {
  return `/pay/${reference}`;
}

/**
 * Phase 5: open the checkout for one of the account's own appointments. The
 * locked flow is booking → AI draft → payment → meeting, so the gate is the
 * report: no finished interview, no checkout (the dashboard only offers the
 * button once the draft is ready). Reopening returns the same pending
 * checkout instead of minting another — payment.appointment_id is unique and
 * the appointment row is locked for the duration of the decision.
 */
export async function startPayment(
  account: CurrentPatient,
  input: { appointmentId: string },
): Promise<PaymentResult<{ path: string }>> {
  const [owned] = await db
    .select({
      appointmentId: appointment.id,
      clinicId: appointment.clinicId,
      reportId: reportTable.id,
    })
    .from(appointment)
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .leftJoin(interviewSession, eq(interviewSession.appointmentId, appointment.id))
    .leftJoin(reportTable, eq(reportTable.interviewSessionId, interviewSession.id))
    .where(and(eq(appointment.id, input.appointmentId), eq(patient.accountId, account.id)))
    .limit(1);
  if (!owned) {
    return { ok: false, error: "appointment_not_found" };
  }
  if (!owned.reportId) {
    return { ok: false, error: "draft_not_ready" };
  }

  const provider = createPaymentProvider();

  return db.transaction(async (tx) => {
    // Serialise concurrent opens for this appointment so the loser reads the
    // winner's checkout instead of colliding on the unique index.
    await tx
      .select({ id: appointment.id })
      .from(appointment)
      .where(eq(appointment.id, owned.appointmentId))
      .for("update");

    const [existing] = await tx
      .select({ status: payment.status, providerReference: payment.providerReference })
      .from(payment)
      .where(eq(payment.appointmentId, owned.appointmentId))
      .limit(1);
    if (existing) {
      if (existing.status === "succeeded") {
        return { ok: false, error: "already_paid" };
      }
      return { ok: true, path: checkoutPath(existing.providerReference) };
    }

    const fee = consultationFee();
    const checkout = await provider.createCheckout(fee);
    const [row] = await tx
      .insert(payment)
      .values({
        appointmentId: owned.appointmentId,
        amountMinor: fee.amountMinor,
        currency: fee.currency,
        provider: provider.name,
        providerReference: checkout.reference,
      })
      .returning({ id: payment.id });

    await appendAuditTx(tx, {
      clinicId: owned.clinicId,
      actorType: "patient",
      actorId: account.id,
      action: "payment.started",
      subjectType: "payment",
      subjectId: row.id,
      metadata: {
        appointmentId: owned.appointmentId,
        amountMinor: fee.amountMinor,
        currency: fee.currency,
      },
    });

    return { ok: true as const, path: checkoutPath(checkout.reference) };
  });
}

/**
 * Settle a checkout the patient was sent to: ask the provider, then record
 * the outcome on the payment and in the audit chain. Confirming an
 * already-succeeded checkout is a no-op — a double-tap on the button is not
 * a second payment.
 */
export async function confirmPayment(
  account: CurrentPatient,
  input: { reference: string },
): Promise<ConfirmResult> {
  const [owned] = await db
    .select({
      id: payment.id,
      appointmentId: payment.appointmentId,
      status: payment.status,
      providerReference: payment.providerReference,
      clinicId: appointment.clinicId,
    })
    .from(payment)
    .innerJoin(appointment, eq(payment.appointmentId, appointment.id))
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .where(and(eq(payment.providerReference, input.reference), eq(patient.accountId, account.id)))
    .limit(1);
  if (!owned) {
    return { ok: false, error: "payment_not_found" };
  }
  if (owned.status === "succeeded") {
    return { ok: true };
  }

  const outcome = await createPaymentProvider().confirm(owned.providerReference);

  if (outcome === "succeeded") {
    await db.transaction(async (tx) => {
      // Only the update that actually flips the row writes the event, so two
      // racing confirms settle once.
      const settled = await tx
        .update(payment)
        .set({ status: "succeeded", settledAt: new Date() })
        .where(and(eq(payment.id, owned.id), ne(payment.status, "succeeded")))
        .returning({ id: payment.id });
      if (settled[0]) {
        await appendAuditTx(tx, {
          clinicId: owned.clinicId,
          actorType: "patient",
          actorId: account.id,
          action: "payment.succeeded",
          subjectType: "payment",
          subjectId: settled[0].id,
          metadata: { appointmentId: owned.appointmentId },
        });
      }
    });
    return { ok: true };
  }

  // failed or unknown: record the failure so the patient sees a real error
  // and the trail shows why the appointment is still unpaid.
  await db.transaction(async (tx) => {
    const failed = await tx
      .update(payment)
      .set({ status: "failed" })
      .where(and(eq(payment.id, owned.id), ne(payment.status, "succeeded")))
      .returning({ id: payment.id });
    if (failed[0]) {
      await appendAuditTx(tx, {
        clinicId: owned.clinicId,
        actorType: "patient",
        actorId: account.id,
        action: "payment.failed",
        subjectType: "payment",
        subjectId: failed[0].id,
        metadata: { appointmentId: owned.appointmentId, outcome },
      });
    }
  });
  return { ok: false, error: "payment_failed" };
}

/**
 * The checkout screen behind /pay/[reference]: everything it renders, and
 * only for the account that owns the payment (a stranger's reference shows
 * the not-found screen).
 */
export async function getCheckoutView(
  account: CurrentPatient,
  reference: string,
): Promise<CheckoutView | null> {
  const [row] = await db
    .select({
      amountMinor: payment.amountMinor,
      currency: payment.currency,
      status: payment.status,
    })
    .from(payment)
    .innerJoin(appointment, eq(payment.appointmentId, appointment.id))
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .where(and(eq(payment.providerReference, reference), eq(patient.accountId, account.id)))
    .limit(1);
  return row ?? null;
}
