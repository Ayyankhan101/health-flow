import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, auditEvent, payment } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { FakePaymentProvider } from "@/packages/payments";
import { attachReport, bookAppointment, doctorAppointments } from "../appointments";
import { callAccess } from "../call";
import { finishConsultation } from "../consultation";
import { listNotifications } from "../notifications";
import { confirmPayment, startPayment } from "../payment";
import { patientHistory } from "../records";
import { appointmentReport, reviewReport } from "../review";
import { aPatient, aSlot, aSubmittedReport, anApprovedDoctor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
});

afterEach(() => {
  vi.unstubAllEnvs();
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
  it("can be done without a symptom report, which opens the call", async () => {
    const { patientId, doctorId, id } = await aVisit({ withReport: false });
    const join = () =>
      callAccess(
        { role: "doctor", verification: "approved", id: doctorId } as never,
        id,
        new Date(Date.now() + 3_600_000),
      );
    await expect(join()).rejects.toMatchObject({ code: "payment_required" });
    await pay(patientId, id);
    await expect(join()).resolves.toMatchObject({ appointmentId: id });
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

  it("cannot be confirmed by another patient who knows the reference", async () => {
    const { patientId, id } = await aVisit();
    const stranger = await aPatient("Stranger");
    const { reference } = await startPayment(patientId, id, provider);
    const asked = vi.spyOn(provider, "confirm");
    await expect(confirmPayment(stranger, reference, provider)).rejects.toMatchObject({
      code: "payment_not_found",
      status: 404,
    });
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();

    const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(visit!.paidAt).toBeNull();
    const [kept] = await db.select().from(payment);
    expect(kept).toMatchObject({ settledAt: null });
    expect(kept!.status).not.toBe("succeeded");

    // The reference is a good one for the patient it belongs to.
    await confirmPayment(patientId, reference, provider);
    const [paid] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(paid!.paidAt).not.toBeNull();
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

describe("telling the doctor about a report sent before payment", () => {
  it("waits for the payment, so the notice never leads to a locked page", async () => {
    const { patientId, doctorId, id } = await aVisit({ withReport: false });
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() + 86_400_000) })
      .where(eq(appointment.id, id));
    await attachReport(patientId, id, await aSubmittedReport(patientId));
    const kinds = async () => (await listNotifications(doctorId)).map((n) => n.kind);
    expect(await kinds()).not.toContain("report_attached");

    await pay(patientId, id);
    expect(await kinds()).toContain("appointment_paid");
  });
});

describe("with payment off", () => {
  beforeEach(() => {
    vi.stubEnv("PAYMENT_PROVIDER", "");
  });

  it("opens the report, the review and the history without a payment", async () => {
    const { patientId, doctorId, id } = await aVisit();
    expect((await appointmentReport(doctorId, id)).content.items.length).toBeGreaterThan(
      0,
    );
    await reviewReport(doctorId, id, {});
    expect((await patientHistory(doctorId, patientId)).patient.fullName).toBe(
      "Amina Khan",
    );
    expect((await doctorAppointments(doctorId))[0]).toMatchObject({
      awaitsPayment: false,
      hasReport: true,
      reviewed: true,
    });
  });

  it("takes no payment", async () => {
    const { patientId, id } = await aVisit();
    await expect(startPayment(patientId, id, provider)).rejects.toMatchObject({
      code: "payment_not_found",
    });
    expect(await db.select().from(payment)).toHaveLength(0);
  });

  it("never locks those visits when payment is turned on later", async () => {
    const { patientId, doctorId, id } = await aVisit();
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    await expect(appointmentReport(doctorId, id)).resolves.toBeTruthy();
    await expect(patientHistory(doctorId, patientId)).resolves.toBeTruthy();
    await expect(startPayment(patientId, id, provider)).rejects.toMatchObject({
      code: "payment_not_found",
    });
  });

  it("keeps a visit finished meanwhile open when payment comes back on", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, doctorId, id } = await aVisit();
    vi.stubEnv("PAYMENT_PROVIDER", "off");
    await reviewReport(doctorId, id, {});
    await finishConsultation(
      doctorId,
      id,
      { notes: "Seen." },
      new Date(Date.now() + 3_600_000),
    );
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    expect((await patientHistory(doctorId, patientId)).records).toHaveLength(1);
  });

  it("opens a visit booked while payment was on once payment is turned off", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { doctorId, id } = await aVisit();
    await expect(appointmentReport(doctorId, id)).rejects.toMatchObject({
      code: "payment_required",
    });
    vi.stubEnv("PAYMENT_PROVIDER", "off");
    await expect(appointmentReport(doctorId, id)).resolves.toBeTruthy();
  });
});
