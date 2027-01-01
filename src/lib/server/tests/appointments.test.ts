import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { auditEvent, doctorProfile, patientProfile } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { clinicDayKey } from "@/lib/time";
import {
  adminAppointments,
  attachableReport,
  appointmentForReport,
  attachReport,
  bookAppointment,
  cancelAppointment,
  doctorAppointments,
  callOpensAt,
  JOIN_EARLY_MS,
  markMissed,
  OVERRUN_MS,
  patientAppointments,
  reportableAppointment,
  rescheduleAppointment,
  savedReportPreview,
} from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { freeSlots, ownSlots } from "../doctors";
import { startIntake } from "../intake";
import { listNotifications } from "../notifications";
import { getPatientProfile, updatePatientProfile } from "../profile";
import { patientReport, saveReport } from "../reports";
import { appointmentReport, reviewReport } from "../review";
import { patientVisit } from "../visit";
import { aPatient, aSlot, anApprovedDoctor, hoursFromNow } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

async function aSubmittedReport(
  patientId: string,
  description = "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
) {
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(patientId, { description, locale: "en" });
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
  });

  it("takes the time out of the doctor's availability when the doctor cancels", async () => {
    const { doctorId, id } = await aBooking();
    await aSlot(doctorId, 72);
    await cancelAppointment({ id: doctorId, role: "doctor" }, id);
    // The doctor chose to drop this visit: the time is not offered again, the other stays.
    expect(await freeSlots(doctorId)).toHaveLength(1);
    expect(await ownSlots(doctorId)).toHaveLength(1);
  });

  it("frees the time again when the patient or an admin cancels", async () => {
    const first = await aBooking();
    await cancelAppointment({ id: first.patientId, role: "patient" }, first.id);
    expect((await freeSlots(first.doctorId)).map((s) => s.id)).toEqual([first.slot.id]);

    const patientId = await aPatient();
    await bookAppointment(patientId, { slotId: first.slot.id });
    const [booked] = await patientAppointments(patientId);
    await cancelAppointment(
      { id: "00000000-0000-0000-0000-000000000000", role: "admin" },
      booked!.id,
    );
    expect((await freeSlots(first.doctorId)).map((s) => s.id)).toEqual([first.slot.id]);
  });

  it("keeps the doctor's time and the cancel together: a refused cancel removes nothing", async () => {
    const { doctorId, patientId, slot, id } = await aBooking();
    await cancelAppointment({ id: patientId, role: "patient" }, id);
    await expect(
      cancelAppointment({ id: doctorId, role: "doctor" }, id),
    ).rejects.toMatchObject({ code: "not_confirmed" });
    expect((await freeSlots(doctorId)).map((s) => s.id)).toEqual([slot.id]);
  });

  it("is no longer the patient's to cancel once it has begun, only the doctor's", async () => {
    const { doctorId, patientId, slot, id } = await aBooking();
    await expect(
      cancelAppointment({ id: patientId, role: "patient" }, id, slot.startsAt),
    ).rejects.toMatchObject({ code: "not_confirmed" });
    expect((await patientAppointments(patientId))[0]!.status).toBe("confirmed");
    await cancelAppointment({ id: doctorId, role: "doctor" }, id, slot.startsAt);
    expect((await patientAppointments(patientId))[0]!.status).toBe("cancelled");
  });

  it("tells the patient's page what can still be done", async () => {
    const { patientId, slot } = await aBooking();
    const at = async (minutes: number) => {
      const now = new Date(slot.startsAt.getTime() + minutes * 60_000);
      const [{ canJoin, canMove, canCancel }] = (await patientAppointments(
        patientId,
        now,
      )) as [Awaited<ReturnType<typeof patientAppointments>>[number]];
      return { canJoin, canMove, canCancel };
    };
    const overAt = slot.durationMinutes + OVERRUN_MS / 60_000;
    // The call opens ten minutes before the start, not days ahead.
    expect(await at(-120)).toEqual({ canJoin: false, canMove: true, canCancel: true });
    expect(await at(-119)).toEqual({ canJoin: false, canMove: false, canCancel: true });
    expect(await at(-11)).toMatchObject({ canJoin: false });
    expect(await at(-10)).toEqual({ canJoin: true, canMove: false, canCancel: true });
    expect(await at(0)).toEqual({ canJoin: true, canMove: false, canCancel: false });
    expect(await at(overAt)).toMatchObject({ canJoin: true });
    expect(await at(overAt + 1)).toMatchObject({ canJoin: false });
  });

  it("lists the patient's next visit first, and what is over or cancelled below", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const at = async (hours: number) => {
      const slot = await aSlot(doctorId, hours);
      return (await bookAppointment(patientId, { slotId: slot.id })).id;
    };
    const [over, next, later, cancelled] = [
      await at(2),
      await at(24),
      await at(72),
      await at(48),
    ];
    await cancelAppointment({ id: patientId, role: "patient" }, cancelled);
    const rows = await patientAppointments(patientId, hoursFromNow(5));
    expect(rows.map((row) => row.id)).toEqual([next, later, cancelled, over]);
  });

  it("says when the call opens, until it does", async () => {
    const { patientId, slot, id } = await aBooking();
    const opensAt = new Date(slot.startsAt.getTime() - JOIN_EARLY_MS);
    const early = new Date(opensAt.getTime() - 60_000);
    const [before] = await patientAppointments(patientId, early);
    expect(before!.opensAt?.toISOString()).toBe(opensAt.toISOString());
    expect((await patientVisit(patientId, id, early)).opensAt).toEqual(opensAt);
    // Once it is open, or the visit is no longer open, there is no time to name.
    expect((await patientAppointments(patientId, opensAt))[0]!.opensAt).toBeNull();
    await cancelAppointment({ id: patientId, role: "patient" }, id, early);
    expect((await patientAppointments(patientId, early))[0]!.opensAt).toBeNull();
  });

  it("opens any time in a demo that asks for it, and never for real patients", () => {
    const startsAt = new Date("2027-03-01T09:00:00Z");
    const tenMinutesEarly = new Date("2027-03-01T08:50:00Z");
    const longBefore = new Date("2027-01-01T00:00:00Z");
    const demo = { DATA_MODE: "demo", DEMO_CALL_ANYTIME: "1" };
    expect(callOpensAt(startsAt, demo) <= longBefore).toBe(true);
    for (const env of [
      {},
      { DATA_MODE: "demo" },
      { DATA_MODE: "demo", DEMO_CALL_ANYTIME: "0" },
      { DATA_MODE: "real", DEMO_CALL_ANYTIME: "1" },
      { DEMO_CALL_ANYTIME: "1" },
    ]) {
      expect(callOpensAt(startsAt, env), JSON.stringify(env)).toEqual(tenMinutesEarly);
    }
  });

  it("is no longer the admin's to cancel once it has begun, as for the patient", async () => {
    const { doctorId, slot, id } = await aBooking();
    const admin = { id: "00000000-0000-0000-0000-000000000000", role: "admin" as const };
    const canCancel = async (now: Date) =>
      (await adminAppointments({}, now)).find((row) => row.id === id)!.canCancel;
    expect(await canCancel(new Date())).toBe(true);
    expect(await canCancel(slot.startsAt)).toBe(false);
    await expect(cancelAppointment(admin, id, slot.startsAt)).rejects.toMatchObject({
      code: "not_confirmed",
    });
    expect((await adminAppointments({}, slot.startsAt))[0]!.status).toBe("confirmed");

    // A suspended doctor cannot close the visit, so the admin may cancel it.
    await db
      .update(doctorProfile)
      .set({ status: "suspended" })
      .where(eq(doctorProfile.userId, doctorId));
    expect(await canCancel(slot.startsAt)).toBe(true);
    await cancelAppointment(admin, id, slot.startsAt);
    expect((await adminAppointments({}, slot.startsAt))[0]!.status).toBe("cancelled");
  });

  it("stays the patient's to cancel when the doctor was suspended and cannot close it", async () => {
    const { doctorId, patientId, slot, id } = await aBooking();
    await db
      .update(doctorProfile)
      .set({ status: "suspended" })
      .where(eq(doctorProfile.userId, doctorId));
    // The server refuses the call and another time, so neither is offered.
    for (const now of [slot.startsAt, new Date()]) {
      const [mine] = await patientAppointments(patientId, now);
      expect(mine).toMatchObject({ canJoin: false, canMove: false, canCancel: true });
      expect(await patientVisit(patientId, id, now)).toMatchObject({ canJoin: false });
    }
    await cancelAppointment({ id: patientId, role: "patient" }, id, slot.startsAt);
    expect((await patientAppointments(patientId))[0]).toMatchObject({
      status: "cancelled",
      canCancel: false,
    });
  });

  it("is marked missed only once its time has passed", async () => {
    const { doctorId, patientId, id } = await aBooking(24);
    await expect(markMissed(doctorId, id)).rejects.toMatchObject({
      code: "not_over_yet",
    });
    await markMissed(doctorId, id, hoursFromNow(26));
    expect((await patientAppointments(patientId))[0]!.status).toBe("missed");
  });

  it("tells the patient that the visit was marked missed", async () => {
    const { doctorId, patientId, id } = await aBooking(24);
    expect(await kinds(patientId)).not.toContain("appointment_missed");
    await markMissed(doctorId, id, hoursFromNow(26));
    const notice = (await listNotifications(patientId)).find(
      (n) => n.kind === "appointment_missed",
    );
    expect(notice).toMatchObject({ appointmentId: id, readAt: null });
  });

  it("shows the admin appointments without any clinical content", async () => {
    await aBooking();
    const [row] = await adminAppointments();
    expect(Object.keys(row!).sort()).toEqual(
      ["canCancel", "doctorName", "id", "patientName", "startsAt", "status"].sort(),
    );
    await cancelAppointment(
      { id: "00000000-0000-0000-0000-000000000000", role: "admin" },
      row!.id,
    );
  });
});

describe("the doctor's list of visits", () => {
  it("shows the coming ones first, soonest on top, then the past, newest first", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const visit = async (hours: number) => {
      const slot = await aSlot(doctorId, hours);
      return (await bookAppointment(patientId, { slotId: slot.id })).id;
    };
    // Booked in no order; "now" is a day and a half after the second one.
    const farAgo = await visit(24);
    const later = await visit(96);
    const justOver = await visit(48);
    const soon = await visit(72);
    const evenLater = await visit(120);
    const now = hoursFromNow(60);
    const ids = (await doctorAppointments(doctorId, {}, now)).map((row) => row.id);
    expect(ids).toEqual([soon, later, evenLater, justOver, farAgo]);
    const filtered = await doctorAppointments(doctorId, { status: "confirmed" }, now);
    expect(filtered.map((row) => row.id)).toEqual(ids);
  });

  it("filters by the day in Pakistan before it counts the rows", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId, 30);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await aSlot(doctorId, 80).then((other) =>
      bookAppointment(patientId, { slotId: other.id }),
    );
    const day = clinicDayKey(slot.startsAt);
    expect((await doctorAppointments(doctorId, { day })).map((row) => row.id)).toEqual([
      id,
    ]);
  });
});

describe("doctor review", () => {
  it("is open only to the appointment's own doctor", async () => {
    const { id, doctorId } = await aBooking();
    const report = await appointmentReport(doctorId, id);
    expect(report.reviewed).toBe(false);
    await expect(appointmentReport(await anApprovedDoctor(), id)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await doctorAppointments(doctorId))[0]).toMatchObject({ hasReport: true });
  });

  it("keeps the AI draft beside the doctor's edit and locks the patient out", async () => {
    const { id, doctorId, patientId, submissionId } = await aBooking();
    await reviewReport(
      doctorId,
      id,
      { duration: "3 days on questioning" },
      { duration: "Asked again during the visit" },
    );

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

/** A confirmed appointment that has no report yet: the state right after booking. */
async function aBookingWithoutReport(hours = 24) {
  const patientId = await aPatient("Amina Khan");
  const doctorId = await anApprovedDoctor({ fullName: "Dr Bilal" });
  const slot = await aSlot(doctorId, hours);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  return { patientId, doctorId, slot, id };
}

const attachEvents = async () =>
  (await db.select().from(auditEvent)).filter(
    (event) => event.action === "appointment.report_attached",
  );

describe("adding a report after booking", () => {
  it("attaches the patient's own submitted report and records who did it", async () => {
    const { patientId, doctorId, id } = await aBookingWithoutReport();
    const submissionId = await aSubmittedReport(patientId);

    await attachReport(patientId, id, submissionId);
    await attachReport(patientId, id, submissionId);
    // The doctor is told once, even when the patient sends twice.
    expect((await kinds(doctorId)).filter((kind) => kind === "report_attached")).toEqual([
      "report_attached",
    ]);

    expect((await patientAppointments(patientId))[0]).toMatchObject({
      id,
      submissionId,
      canAddReport: false,
    });
    expect((await doctorAppointments(doctorId))[0]).toMatchObject({ hasReport: true });
    const [event] = await attachEvents();
    expect(event).toMatchObject({
      actorType: "patient",
      actorId: patientId,
      subjectType: "appointment",
      subjectId: id,
    });
  });

  it("succeeds when the same report is attached twice, with one audit event", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    const submissionId = await aSubmittedReport(patientId);
    await attachReport(patientId, id, submissionId);
    await attachReport(patientId, id, submissionId);
    expect(await attachEvents()).toHaveLength(1);
  });

  it("refuses another patient's appointment, and another patient's report", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    const stranger = await aPatient();
    const theirs = await aSubmittedReport(stranger);
    const mine = await aSubmittedReport(patientId);

    await expect(attachReport(stranger, id, theirs)).rejects.toMatchObject({
      code: "not_found",
    });
    await expect(attachReport(patientId, id, theirs)).rejects.toMatchObject({
      code: "not_found",
    });
    expect((await patientAppointments(patientId))[0]!.submissionId).toBeNull();
    await expect(attachReport(patientId, id, mine)).resolves.toBeUndefined();
  });

  it("refuses a cancelled appointment", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    const submissionId = await aSubmittedReport(patientId);
    await cancelAppointment({ id: patientId, role: "patient" }, id);
    await expect(attachReport(patientId, id, submissionId)).rejects.toMatchObject({
      code: "not_confirmed",
    });
  });

  it("closes when the call is about to open, because the doctor must review first", async () => {
    const { patientId, slot, id } = await aBookingWithoutReport();
    const submissionId = await aSubmittedReport(patientId);
    const cutoff = slot.startsAt.getTime() - JOIN_EARLY_MS;

    await expect(
      attachReport(patientId, id, submissionId, new Date(cutoff)),
    ).rejects.toMatchObject({ code: "too_late_to_add_report" });
    await expect(
      attachReport(patientId, id, submissionId, new Date(cutoff - 1000)),
    ).resolves.toBeUndefined();
  });

  it("refuses a second, different report on the same appointment", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    const first = await aSubmittedReport(patientId);
    await attachReport(patientId, id, first);

    const second = await aSubmittedReport(patientId);
    await expect(attachReport(patientId, id, second)).rejects.toMatchObject({
      code: "appointment_has_report",
    });
  });

  it("refuses a report that another live appointment already holds", async () => {
    const first = await aBookingWithoutReport();
    const submissionId = await aSubmittedReport(first.patientId);
    await attachReport(first.patientId, first.id, submissionId);
    const second = await bookAppointment(first.patientId, {
      slotId: (await aSlot(await anApprovedDoctor(), 72)).id,
    });
    await expect(
      attachReport(first.patientId, second.id, submissionId),
    ).rejects.toMatchObject({ code: "report_already_attached" });
  });

  it("refuses an unsent report, and refuses without consent", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    await grantConsent(patientId, { locale: "en" });
    const unsent = await startIntake(patientId, {
      description: "I feel tired.",
      locale: "en",
    });
    await expect(attachReport(patientId, id, unsent.submissionId)).rejects.toMatchObject({
      code: "report_not_submitted",
    });

    const submissionId = await aSubmittedReport(patientId);
    await withdrawConsent(patientId);
    await expect(attachReport(patientId, id, submissionId)).rejects.toMatchObject({
      code: "consent_required",
    });
  });
});

describe("which appointment the intake page may add answers to", () => {
  it("is an own, confirmed appointment with no report, before the call opens", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    expect(await reportableAppointment(patientId, id)).toMatchObject({
      id,
      doctorName: "Dr Bilal",
    });
    expect((await patientAppointments(patientId))[0]).toMatchObject({
      canAddReport: true,
    });
  });

  it("ignores anything else instead of failing", async () => {
    const { patientId, slot, id } = await aBookingWithoutReport();
    const stranger = await aPatient();
    expect(await reportableAppointment(stranger, id)).toBeNull();
    expect(await reportableAppointment(patientId, "not-a-uuid")).toBeNull();
    expect(
      await reportableAppointment(patientId, "00000000-0000-0000-0000-000000000000"),
    ).toBeNull();
    expect(
      await reportableAppointment(
        patientId,
        id,
        new Date(slot.startsAt.getTime() - JOIN_EARLY_MS),
      ),
    ).toBeNull();

    await attachReport(patientId, id, await aSubmittedReport(patientId));
    expect(await reportableAppointment(patientId, id)).toBeNull();

    const other = await aBookingWithoutReport(48);
    await cancelAppointment({ id: other.patientId, role: "patient" }, other.id);
    expect(await reportableAppointment(other.patientId, other.id)).toBeNull();
  });
});

describe("an appointment booked too close to its time", () => {
  it("is still recognised as the patient's, but closed to answers, so the page can say so", async () => {
    const { patientId, slot, id } = await aBookingWithoutReport();
    const cutoff = new Date(slot.startsAt.getTime() - JOIN_EARLY_MS);

    expect(await appointmentForReport(patientId, id)).toMatchObject({ id, open: true });
    expect(await appointmentForReport(patientId, id, cutoff)).toMatchObject({
      id,
      open: false,
    });
    expect(await reportableAppointment(patientId, id, cutoff)).toBeNull();
  });

  it("says nothing about another patient's, a cancelled one, one with answers, or a made-up id", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    expect(await appointmentForReport(await aPatient(), id)).toBeNull();
    expect(await appointmentForReport(patientId, "not-a-uuid")).toBeNull();

    await attachReport(patientId, id, await aSubmittedReport(patientId));
    expect(await appointmentForReport(patientId, id)).toBeNull();

    const other = await aBookingWithoutReport(48);
    await cancelAppointment({ id: other.patientId, role: "patient" }, other.id);
    expect(await appointmentForReport(other.patientId, other.id)).toBeNull();
  });
});

describe("the saved report offered after booking", () => {
  it("gives its date and warning but no words, until an appointment holds it", async () => {
    const { patientId, id } = await aBookingWithoutReport();
    expect(await savedReportPreview(patientId)).toBeNull();

    const submissionId = await aSubmittedReport(patientId);
    const preview = await savedReportPreview(patientId);
    expect(preview).toMatchObject({ submissionId, warning: null });
    expect(preview!.submittedAt).toBeInstanceOf(Date);
    // The summary asks for the password, so nothing of it is given here.
    expect(JSON.stringify(preview)).not.toContain("cough");

    await attachReport(patientId, id, submissionId);
    expect(await savedReportPreview(patientId)).toBeNull();

    const other = await aBookingWithoutReport(48);
    await aSubmittedReport(other.patientId, "I have severe chest pain.");
    expect((await savedReportPreview(other.patientId))!.warning).toBe("emergency");
  });
});
