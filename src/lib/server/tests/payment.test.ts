import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent, payment } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { FakePaymentProvider } from "@/packages/payments";
import { bookAppointment } from "../appointments";
import { callAccess } from "../call";
import { finishConsultation } from "../consultation";
import { listNotifications } from "../notifications";
import { confirmPayment, startPayment } from "../payment";
import { patientHistory } from "../records";
import { appointmentReport, reviewReport } from "../review";
import { aPatient, aSlot, aSubmittedReport, anApprovedDoctor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

/** A booked visit; the patient has described the problem only when asked to. */
async function aVisit(options: { withReport: boolean } = { withReport: true }) {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, 1);
  const submissionId = options.withReport ? await aSubmittedReport(patientId) : null;
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  return { patientId, doctorId, submissionId, id };
}

const provider = new FakePaymentProvider();

async function pay(patientId: string, appointmentId: string) {
  const checkout = await startPayment(patientId, appointmentId, provider);
  await confirmPayment(patientId, checkout.reference, provider);
}

describe("paying for a visit", () => {
  it("needs the symptom report first", async () => {
    const { patientId, id } = await aVisit({ withReport: false });
    await expect(startPayment(patientId, id, provider)).rejects.toMatchObject({
      code: "draft_not_ready",
    });
  });

  it("opens one checkout and returns the same one when asked again", async () => {
    const { patientId, id } = await aVisit();
    const first = await startPayment(patientId, id, provider);
    const second = await startPayment(patientId, id, provider);
    expect(second.reference).toBe(first.reference);
    expect(first).toMatchObject({ amountMinor: 200000, currency: "PKR" });
    expect(await db.select().from(payment)).toHaveLength(1);
  });

  it("marks the visit paid, tells the doctor and records it", async () => {
    const { patientId, doctorId, id } = await aVisit();
    await pay(patientId, id);

    const [row] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(row!.paidAt).not.toBeNull();
    expect((await listNotifications(doctorId)).map((n) => n.kind)).toContain(
      "appointment_paid",
    );
    const actions = (await db.select().from(auditEvent)).map((event) => event.action);
    expect(actions).toContain("payment.succeeded");
  });

  it("is not charged twice", async () => {
    const { patientId, id } = await aVisit();
    await pay(patientId, id);
    await expect(startPayment(patientId, id, provider)).rejects.toMatchObject({
      code: "already_paid",
    });
  });

  it("stays unpaid when the provider does not confirm", async () => {
    const { patientId, id } = await aVisit();
    await startPayment(patientId, id, provider);
    await expect(
      confirmPayment(patientId, "someone_elses_reference", provider),
    ).rejects.toMatchObject({ code: "payment_not_found" });
    const [row] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(row!.paidAt).toBeNull();
  });

  it("cannot be paid by another patient", async () => {
    const { id } = await aVisit();
    const stranger = await aPatient("Stranger");
    await expect(startPayment(stranger, id, provider)).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("what the doctor sees before payment", () => {
  it("opens nothing clinical until the visit is paid", async () => {
    const { patientId, doctorId, id } = await aVisit();

    await expect(appointmentReport(doctorId, id)).rejects.toMatchObject({
      code: "payment_required",
    });
    await expect(reviewReport(doctorId, id, {})).rejects.toMatchObject({
      code: "payment_required",
    });
    await expect(
      finishConsultation(doctorId, id, { notes: "x" }, new Date(Date.now() + 3_600_000)),
    ).rejects.toMatchObject({ code: "payment_required" });
    await expect(
      callAccess(
        { role: "doctor", verification: "approved", id: doctorId } as never,
        id,
        new Date(Date.now() + 3_600_000),
      ),
    ).rejects.toMatchObject({ code: "payment_required" });
    await expect(patientHistory(doctorId, patientId)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("opens the report and the history once the visit is paid", async () => {
    const { patientId, doctorId, id } = await aVisit();
    await pay(patientId, id);

    const report = await appointmentReport(doctorId, id);
    expect(report.content.originalWords.length).toBeGreaterThan(0);
    const history = await patientHistory(doctorId, patientId);
    expect(history.patient.fullName).toBe("Amina Khan");
  });
});
