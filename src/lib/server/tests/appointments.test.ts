import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { patientProfile } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import {
  adminAppointments,
  attachableReport,
  bookAppointment,
  cancelAppointment,
  doctorAppointments,
  markMissed,
  patientAppointments,
  rescheduleAppointment,
} from "../appointments";
import { grantConsent } from "../consent";
import { freeSlots } from "../doctors";
import { startIntake } from "../intake";
import { listNotifications } from "../notifications";
import { getPatientProfile, updatePatientProfile } from "../profile";
import { patientReport, saveReport } from "../reports";
import { appointmentReport, reviewReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor, hoursFromNow, payFor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

async function aSubmittedReport(patientId: string) {
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, {
    description:
      "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies.",
    locale: "en",
  });
  await saveReport(patientId, draft.submissionId, {});
  return draft.submissionId;
}

async function aBooking(hours = 24) {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor();
  const slot = await aSlot(doctorId, hours);
  const submissionId = await aSubmittedReport(patientId);
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  return { patientId, doctorId, slot, submissionId, id };
}

const kinds = async (userId: string) =>
  (await listNotifications(userId)).map((n) => n.kind);

describe("booking", () => {
  it("books a free slot with the report attached and tells the doctor", async () => {
    const { patientId, doctorId, submissionId, id } = await aBooking();
    expect(await freeSlots(doctorId)).toEqual([]);
    const [mine] = await patientAppointments(patientId);
    expect(mine).toMatchObject({
      id,
      status: "confirmed",
      submissionId,
      reviewed: false,
    });
    expect(await kinds(doctorId)).toContain("appointment_booked");
  });

  it("gives one slot to only one of two patients racing for it", async () => {
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const [a, b] = [await aPatient(), await aPatient()];
    const results = await Promise.allSettled([
      bookAppointment(a, { slotId: slot.id }),
      bookAppointment(b, { slotId: slot.id }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({
      reason: { code: "slot_taken" },
    });
  });

  it("does not put one patient in two consultations at once", async () => {
    const patientId = await aPatient();
    const first = await aSlot(await anApprovedDoctor(), 24);
    const second = await aSlot(await anApprovedDoctor(), 24);
    await bookAppointment(patientId, { slotId: first.id });
    await expect(bookAppointment(patientId, { slotId: second.id })).rejects.toMatchObject(
      {
        code: "patient_busy",
      },
    );
  });

  it("attaches only the patient's own, submitted report", async () => {
    const patientId = await aPatient();
    const other = await aPatient();
    const theirs = await aSubmittedReport(other);
    await grantConsent(patientId, { locale: "en" });
    const unsent = await startIntake(patientId, {
      description: "I feel tired.",
      locale: "en",
    });
    const slot = await aSlot(await anApprovedDoctor());

    await expect(
      bookAppointment(patientId, { slotId: slot.id, submissionId: theirs }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      bookAppointment(patientId, { slotId: slot.id, submissionId: unsent.submissionId }),
    ).rejects.toMatchObject({ code: "report_not_submitted" });
  });
});

describe("changing an appointment", () => {
  it("lets the patient reschedule two hours or more ahead, freeing the old slot", async () => {
    const { patientId, doctorId, slot, id } = await aBooking(24);
    const later = await aSlot(doctorId, 48);
    await rescheduleAppointment(patientId, id, later.id);
    expect((await freeSlots(doctorId)).map((s) => s.id)).toEqual([slot.id]);
    expect(await kinds(doctorId)).toContain("appointment_rescheduled");
  });

  it("refuses to reschedule inside the last two hours", async () => {
    const { patientId, doctorId, id } = await aBooking(1);
    const later = await aSlot(doctorId, 48);
    await expect(rescheduleAppointment(patientId, id, later.id)).rejects.toMatchObject({
      code: "too_late_to_reschedule",
    });
  });

  it("can be cancelled by either side, but by nobody else", async () => {
    const { doctorId, patientId, id } = await aBooking();
    await expect(
      cancelAppointment({ id: await aPatient(), role: "patient" }, id),
    ).rejects.toMatchObject({ code: "not_found" });
    await cancelAppointment({ id: doctorId, role: "doctor" }, id);
    expect((await patientAppointments(patientId))[0]!.status).toBe("cancelled");
    expect(await kinds(patientId)).toContain("appointment_cancelled");
    expect(await freeSlots(doctorId)).toHaveLength(1);
  });

  it("is marked missed only once its time has passed", async () => {
    const { doctorId, patientId, id } = await aBooking(24);
    await expect(markMissed(doctorId, id)).rejects.toMatchObject({
      code: "not_over_yet",
    });
    await markMissed(doctorId, id, hoursFromNow(26));
    expect((await patientAppointments(patientId))[0]!.status).toBe("missed");
  });

  it("shows the admin appointments without any clinical content", async () => {
    await aBooking();
    const [row] = await adminAppointments();
    expect(Object.keys(row!).sort()).toEqual(
      ["doctorName", "id", "patientName", "startsAt", "status"].sort(),
    );
    await cancelAppointment(
      { id: "00000000-0000-0000-0000-000000000000", role: "admin" },
      row!.id,
    );
  });
});

describe("doctor review", () => {
  it("is open only to the appointment's own doctor", async () => {
    const { id, doctorId, patientId } = await aBooking();
    await payFor(patientId, id);
    const report = await appointmentReport(doctorId, id);
    expect(report.patient.fullName).toBe("Amina Khan");
    expect(report.reviewed).toBe(false);
    await expect(appointmentReport(await anApprovedDoctor(), id)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await doctorAppointments(doctorId))[0]).toMatchObject({ hasReport: true });
  });

  it("keeps the AI draft beside the doctor's edit and locks the patient out", async () => {
    const { id, doctorId, patientId, submissionId } = await aBooking();
    await payFor(patientId, id);
    await reviewReport(doctorId, id, { duration: "3 days on questioning" });

    const report = await appointmentReport(doctorId, id);
    const value = (content: typeof report.content) =>
      content.items.find((item) => item.slot === "duration")!.value;
    expect(report.reviewed).toBe(true);
    expect(value(report.content)).toBe("3 days on questioning");
    expect(value(report.original)).toBe("for 2 days");
    expect((await patientReport(patientId, submissionId)).kind).toBe("doctor");
    await expect(saveReport(patientId, submissionId, {})).rejects.toMatchObject({
      code: "already_reviewed",
    });
  });
});

describe("patient profile", () => {
  it("saves details and encrypts known conditions", async () => {
    const patientId = await aPatient();
    await updatePatientProfile(patientId, {
      fullName: "Sana Gul",
      dateOfBirth: "1990-05-04",
      gender: "female",
      knownConditions: "Asthma since childhood",
    });
    expect(await getPatientProfile(patientId)).toMatchObject({
      fullName: "Sana Gul",
      dateOfBirth: "1990-05-04",
      gender: "female",
      knownConditions: "Asthma since childhood",
    });
    const [row] = await db
      .select()
      .from(patientProfile)
      .where(eq(patientProfile.userId, patientId));
    expect(row!.knownConditionsCipher).not.toContain("Asthma");
  });

  it("rejects an impossible date of birth", async () => {
    const patientId = await aPatient();
    await expect(
      updatePatientProfile(patientId, { fullName: "A B", dateOfBirth: "2999-01-01" }),
    ).rejects.toMatchObject({ code: "invalid_date_of_birth" });
  });
});

describe("the report offered when booking", () => {
  it("is the latest submitted report that no visit holds", async () => {
    const patientId = await aPatient();
    expect(await attachableReport(patientId)).toBeNull();
    const submissionId = await aSubmittedReport(patientId);
    expect(await attachableReport(patientId)).toBe(submissionId);

    const slot = await aSlot(await anApprovedDoctor());
    const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
    expect(await attachableReport(patientId)).toBeNull();

    await cancelAppointment({ id: patientId, role: "patient" }, id);
    expect(await attachableReport(patientId)).toBe(submissionId);
  });
});
