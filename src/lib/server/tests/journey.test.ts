import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { appointment } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  bookAppointment,
  doctorAppointments,
  rescheduleAppointment,
} from "../appointments";
import { grantConsent } from "../consent";
import { startIntake } from "../intake";
import { saveReport } from "../reports";
import { patientVisit } from "../visit";
import { appointmentReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor, payFor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

const WORDS =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies.";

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
  it("attaches the draft to the booked visit", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    expect(await submissionOf(appointmentId)).toBeNull();

    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    expect(await submissionOf(appointmentId)).toBe(draft.submissionId);
  });

  it("takes the whole path: book, describe, submit, pay, then the doctor reads it", async () => {
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    await saveReport(patientId, draft.submissionId, {});
    await expect(appointmentReport(doctorId, appointmentId)).rejects.toMatchObject({
      code: "payment_required",
    });

    await payFor(patientId, appointmentId);
    const report = await appointmentReport(doctorId, appointmentId);
    expect(report.content.originalWords).toEqual([WORDS]);
  });

  it("replaces a draft that was never submitted when the patient starts again", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    const first = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    const second = await startIntake(patientId, {
      description: `${WORDS} Also a sore throat.`,
      locale: "en",
      appointmentId,
    });
    expect(second.submissionId).not.toBe(first.submissionId);
    expect(await submissionOf(appointmentId)).toBe(second.submissionId);
  });

  it("keeps a submitted report on the visit instead of replacing it", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    await saveReport(patientId, draft.submissionId, {});
    await expect(
      startIntake(patientId, { description: WORDS, locale: "en", appointmentId }),
    ).rejects.toMatchObject({ code: "report_already_attached" });
    expect(await submissionOf(appointmentId)).toBe(draft.submissionId);
  });

  it("will not attach to someone else's visit", async () => {
    const { appointmentId } = await aBookedVisit();
    const stranger = await aPatient("Stranger");
    await grantConsent(stranger, { locale: "en" });
    await expect(
      startIntake(stranger, { description: WORDS, locale: "en", appointmentId }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("where a visit stands for the patient", () => {
  it("moves from booked to describing, to checking, to paid", async () => {
    const { patientId, appointmentId } = await aBookedVisit();
    expect(await patientVisit(patientId, appointmentId)).toMatchObject({
      step: "describe",
      doctorName: expect.any(String),
    });

    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    expect((await patientVisit(patientId, appointmentId)).step).toBe("describe");

    await saveReport(patientId, draft.submissionId, {});
    expect(await patientVisit(patientId, appointmentId)).toMatchObject({
      step: "pay",
      submissionId: draft.submissionId,
      fee: { amountMinor: expect.any(Number), currency: "PKR" },
    });

    await payFor(patientId, appointmentId);
    expect((await patientVisit(patientId, appointmentId)).step).toBe("sent");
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
    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    await saveReport(patientId, draft.submissionId, {});

    const [before] = await doctorAppointments(doctorId);
    expect(before).toMatchObject({
      id: appointmentId,
      paid: false,
      hasReport: false,
      redFlag: null,
    });

    await payFor(patientId, appointmentId);
    const [after] = await doctorAppointments(doctorId);
    expect(after).toMatchObject({ paid: true, hasReport: true });
  });
});

describe("moving a paid visit", () => {
  it("keeps it paid, with its report, at the new time", async () => {
    const { patientId, doctorId, appointmentId } = await aBookedVisit();
    const draft = await startIntake(patientId, {
      description: WORDS,
      locale: "en",
      appointmentId,
    });
    await saveReport(patientId, draft.submissionId, {});
    await payFor(patientId, appointmentId);

    const later = await aSlot(doctorId, 72);
    await rescheduleAppointment(patientId, appointmentId, later.id);

    expect((await patientVisit(patientId, appointmentId)).step).toBe("sent");
    const report = await appointmentReport(doctorId, appointmentId);
    expect(report.content.originalWords).toEqual([WORDS]);
  });
});
