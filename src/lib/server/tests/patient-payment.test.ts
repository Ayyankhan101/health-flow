import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import {
  appointment,
  auditEvent,
  clinic,
  doctor,
  interviewSession,
  patient,
  patientAccount,
  payment,
  report,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { consultationFee } from "@/packages/payments";
import { hashPassword } from "@/packages/tenancy";
import { listUpcomingAppointments } from "../booking";
import { confirmPayment, startPayment } from "../payment";
import type { CurrentPatient } from "../patient-auth";

beforeEach(async () => {
  await resetDatabase();
});

async function seedClinic(name: string): Promise<string> {
  const [clinicRow] = await db.insert(clinic).values({ name }).returning();
  return clinicRow.id;
}

let doctorSeq = 0;

async function seedDoctor(clinicId: string): Promise<string> {
  doctorSeq += 1;
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(doctor)
    .values({
      clinicId,
      email: `dr-${doctorSeq}@payment.test`,
      passwordHash,
      displayName: "Dr. Payment",
    })
    .returning();
  return row.id;
}

async function seedAccount(email: string): Promise<CurrentPatient> {
  const passwordHash = await hashPassword("integration-test-password");
  const [row] = await db
    .insert(patientAccount)
    .values({ email, displayName: "Payment Patient", passwordHash, emailVerifiedAt: new Date() })
    .returning();
  return { id: row.id, email: row.email, displayName: row.displayName };
}

async function seedAppointment(account: CurrentPatient, clinicId: string): Promise<string> {
  doctorSeq += 1;
  const doctorId = await seedDoctor(clinicId);
  const [patientRow] = await db
    .insert(patient)
    .values({ clinicId, accountId: account.id, firstName: "Payment" })
    .returning();
  const [row] = await db
    .insert(appointment)
    .values({
      clinicId,
      doctorId,
      patientId: patientRow.id,
      scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000),
    })
    .returning();
  return row.id;
}

/** A draft that is finished and has a report: the gate payment opens behind. */
async function markDraftReady(appointmentId: string): Promise<void> {
  const [session] = await db
    .insert(interviewSession)
    .values({ appointmentId, templateId: "general", status: "completed" })
    .returning();
  await db.insert(report).values({
    interviewSessionId: session.id,
    status: "ready",
    quality: { verified: 0, unverified: 0, notProvided: 0, total: 0 },
    bankVersion: "test",
  });
}

function referenceFrom(path: string): string {
  return path.replace("/pay/", "");
}

/**
 * Phase 5: payment. The locked flow is booking → AI draft → payment →
 * meeting, so a checkout only opens once the interview has produced a
 * report; the fake provider (dev) settles it and the audit chain records
 * both steps. Stable error codes, four-locale copy on the client.
 */
describe("startPayment", () => {
  it("refuses before the interview has produced a report, writing nothing", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);

    const refused = await startPayment(account, { appointmentId });
    expect(refused).toEqual({ ok: false, error: "draft_not_ready" });

    expect(await db.select().from(payment)).toHaveLength(0);
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });

  it("opens one checkout for a ready draft and keeps it on reopen", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);
    await markDraftReady(appointmentId);

    const opened = await startPayment(account, { appointmentId });
    if (!opened.ok) throw new Error(opened.error);
    expect(opened.path.startsWith("/pay/")).toBe(true);

    const fee = consultationFee();
    const rows = await db.select().from(payment);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      appointmentId,
      status: "pending",
      provider: "fake",
      providerReference: referenceFrom(opened.path),
      amountMinor: fee.amountMinor,
      currency: fee.currency,
    });

    const events = await db.select().from(auditEvent);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      clinicId,
      actorType: "patient",
      actorId: account.id,
      action: "payment.started",
      subjectType: "payment",
      subjectId: rows[0].id,
    });

    // Reopening the checkout path must not mint a second payment
    // (payment.appointment_id is unique).
    const again = await startPayment(account, { appointmentId });
    if (!again.ok) throw new Error(again.error);
    expect(again.path).toBe(opened.path);
    expect(await db.select().from(payment)).toHaveLength(1);
    expect(await db.select().from(auditEvent)).toHaveLength(1);
  });

  it("refuses an appointment that belongs to someone else", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const owner = await seedAccount("owner@test.dev");
    const stranger = await seedAccount("stranger@test.dev");
    const appointmentId = await seedAppointment(owner, clinicId);
    await markDraftReady(appointmentId);

    const refused = await startPayment(stranger, { appointmentId });
    expect(refused).toEqual({ ok: false, error: "appointment_not_found" });

    expect(await db.select().from(payment)).toHaveLength(0);
    expect(await db.select().from(auditEvent)).toHaveLength(0);
  });
});

describe("confirmPayment", () => {
  it("marks the payment succeeded, settles it and audits the step", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);
    await markDraftReady(appointmentId);

    const opened = await startPayment(account, { appointmentId });
    if (!opened.ok) throw new Error(opened.error);

    const confirmed = await confirmPayment(account, { reference: referenceFrom(opened.path) });
    expect(confirmed).toEqual({ ok: true });

    const [row] = await db.select().from(payment);
    expect(row.status).toBe("succeeded");
    expect(row.settledAt).not.toBeNull();

    const events = await db.select().from(auditEvent);
    expect(events.map((event) => event.action)).toEqual([
      "payment.started",
      "payment.succeeded",
    ]);
    expect(events[1]).toMatchObject({
      actorType: "patient",
      actorId: account.id,
      subjectType: "payment",
      subjectId: row.id,
    });
  });

  it("stays idempotent on an already-paid checkout and refuses strangers", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");
    const stranger = await seedAccount("stranger@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);
    await markDraftReady(appointmentId);

    const opened = await startPayment(account, { appointmentId });
    if (!opened.ok) throw new Error(opened.error);
    const reference = referenceFrom(opened.path);
    expect(await confirmPayment(account, { reference })).toEqual({ ok: true });
    expect(await confirmPayment(account, { reference })).toEqual({ ok: true });

    // One settle, one audit event for it — a double-tap on the button is not
    // a second payment.
    expect(await db.select().from(payment)).toHaveLength(1);
    expect(await db.select().from(auditEvent)).toHaveLength(2);

    const refused = await confirmPayment(stranger, { reference });
    expect(refused).toEqual({ ok: false, error: "payment_not_found" });
    const [row] = await db.select().from(payment);
    expect(row.status).toBe("succeeded");
  });

  it("marks the payment failed when the provider does not recognise it", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");
    const appointmentId = await seedAppointment(account, clinicId);
    await markDraftReady(appointmentId);
    // A reference the fake provider never minted: confirming must fail the
    // payment instead of settling it.
    await db.insert(payment).values({
      appointmentId,
      amountMinor: 200000,
      currency: "PKR",
      provider: "fake",
      providerReference: "not_minted_by_the_provider",
    });

    const refused = await confirmPayment(account, {
      reference: "not_minted_by_the_provider",
    });
    expect(refused).toEqual({ ok: false, error: "payment_failed" });

    const [row] = await db.select().from(payment);
    expect(row.status).toBe("failed");
    expect(row.settledAt).toBeNull();
    const events = await db.select().from(auditEvent);
    expect(events.map((event) => event.action)).toEqual(["payment.failed"]);
  });
});

describe("listUpcomingAppointments payment status", () => {
  it("reports none, pending and succeeded from the payment rows", async () => {
    const clinicId = await seedClinic("Payment Clinic");
    const account = await seedAccount("pay@test.dev");

    const unpaidId = await seedAppointment(account, clinicId);
    const pendingId = await seedAppointment(account, clinicId);
    const paidId = await seedAppointment(account, clinicId);
    for (const id of [unpaidId, pendingId, paidId]) await markDraftReady(id);

    const pendingOpened = await startPayment(account, { appointmentId: pendingId });
    if (!pendingOpened.ok) throw new Error(pendingOpened.error);
    const paidOpened = await startPayment(account, { appointmentId: paidId });
    if (!paidOpened.ok) throw new Error(paidOpened.error);
    expect(await confirmPayment(account, { reference: referenceFrom(paidOpened.path) })).toEqual({
      ok: true,
    });

    const rows = await listUpcomingAppointments(account);
    // One row per appointment: payment.appointment_id is unique, so the
    // payment join cannot duplicate a row either.
    expect(rows).toHaveLength(3);
    const byId = new Map(rows.map((row) => [row.appointmentId, row.paymentStatus]));
    expect(byId.get(unpaidId)).toBe("none");
    expect(byId.get(pendingId)).toBe("pending");
    expect(byId.get(paidId)).toBe("succeeded");
  });
});
