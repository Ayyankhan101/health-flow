import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  attachReport,
  bookAppointment,
  doctorAppointments,
  rescheduleAppointment,
} from "../appointments";
import { grantConsent } from "../consent";
import { startIntake } from "../intake";
import { patientVisit } from "../visit";
import { appointmentReport } from "../review";
import {
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  describeFor,
  payFor,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
  vi.stubEnv("PAYMENT_PROVIDER", "fake");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

async function aBookedVisit() {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId);
  await grantConsent(patientId, { locale: "en" });
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  return { patientId, doctorId, appointmentId: id };
}

const submissionOf = async (appointmentId: string) =>
  (await db.select().from(appointment).where(eq(appointment.id, appointmentId)))[0]!
    .submissionId;

describe("describing the problem after booking", () => {
  it("keeps answers off the visit until the patient sends them", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    await startIntake(patientId, { description: WORDS, locale: "en" });
    expect(await submissionOf(appointmentId)).toBeNull();

    const submissionId = await describeFor(patientId, appointmentId, WORDS);
    expect(await submissionOf(appointmentId)).toBe(submissionId);
  });

  it("takes the whole path: book, describe, send, pay, then the doctor reads it", async () => {
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    await describeFor(patientId, appointmentId, WORDS);
    await expect(appointmentReport(doctorId, appointmentId)).rejects.toMatchObject({
      code: "payment_required",
    });

    await payFor(patientId, appointmentId);
    const report = await appointmentReport(doctorId, appointmentId);
    expect(report.content.originalWords).toEqual([WORDS]);
  });

  it("takes the same path without the pay step while payment is off", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "");
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    await describeFor(patientId, appointmentId, WORDS);
    const report = await appointmentReport(doctorId, appointmentId);
    expect(report.content.originalWords).toEqual([WORDS]);
    expect(await patientVisit(patientId, appointmentId)).toMatchObject({
      awaitsPayment: false,
      hasFee: false,
    });
  });

  it("keeps the report on the visit instead of replacing it", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    const first = await describeFor(patientId, appointmentId, WORDS);
    await expect(
      describeFor(patientId, appointmentId, `${WORDS} Also a sore throat.`),
    ).rejects.toMatchObject({ code: "appointment_has_report" });
    expect(await submissionOf(appointmentId)).toBe(first);
  });

  it("will not attach to someone else's visit", async () => {
    const { appointmentId } = await aBookedVisit();
    const stranger = await aPatient("Stranger");
    const submissionId = await aSubmittedReport(stranger);
    await expect(
      attachReport(stranger, appointmentId, submissionId),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("where a visit stands for the patient", () => {
  it("moves from booked to describing, to checking, to paid", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    expect(await patientVisit(patientId, appointmentId)).toMatchObject({
      submissionId: null,
      canAddReport: true,
      awaitsPayment: true,
      doctorName: expect.any(String),
    });

    const submissionId = await describeFor(patientId, appointmentId, WORDS);
    expect(await patientVisit(patientId, appointmentId)).toMatchObject({
      hasFee: true,
      submissionId,
      canAddReport: false,
      awaitsPayment: true,
      fee: { amountMinor: expect.any(Number), currency: "PKR" },
    });

    await payFor(patientId, appointmentId);
    expect((await patientVisit(patientId, appointmentId)).awaitsPayment).toBe(false);
  });

  it("is not found for anyone but the patient", async () => {
    const { appointmentId } = await aBookedVisit();
    const stranger = await aPatient("Stranger");
    await expect(patientVisit(stranger, appointmentId)).rejects.toMatchObject({
      code: "not_found",
    });
  });
});

describe("what a doctor's list shows before payment", () => {
  it("names the visit but nothing from the report until it is paid", async () => {
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    await describeFor(patientId, appointmentId, WORDS);

    const [before] = await doctorAppointments(doctorId);
    expect(before).toMatchObject({
      id: appointmentId,
      awaitsPayment: true,
      hasReport: false,
      redFlag: null,
    });

    await payFor(patientId, appointmentId);
    const [after] = await doctorAppointments(doctorId);
    expect(after).toMatchObject({ awaitsPayment: false, hasReport: true });
  });
});

describe("moving a paid visit", () => {
  it("keeps it paid, with its report, at the new time", async () => {
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    await describeFor(patientId, appointmentId, WORDS);
    await payFor(patientId, appointmentId);

    const later = await aSlot(doctorId, 72);
    await rescheduleAppointment(patientId, appointmentId, later.id);

    expect((await patientVisit(patientId, appointmentId)).awaitsPayment).toBe(false);
    const report = await appointmentReport(doctorId, appointmentId);
    expect(report.content.originalWords).toEqual([WORDS]);
  });
});
