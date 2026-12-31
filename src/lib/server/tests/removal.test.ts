/** A patient removes their account: everything about them goes, nobody else's does. */
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import {
  appointment,
  auditEvent,
  notification,
  rateLimit,
  userAccount,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { login, registerPatient, sessionUser } from "../accounts";
import { bookAppointment } from "../appointments";
import { finishConsultation } from "../consultation";
import { freeSlots } from "../doctors";
import { startIntake } from "../intake";
import { updatePatientProfile } from "../profile";
import { removePatientAccount } from "../removal";
import { appointmentReport, reviewReport } from "../review";
import {
  PASSWORD,
  aPatient,
  aSlot,
  aSubmittedReport,
  anApprovedDoctor,
  stopTheClock,
} from "./fixtures";

const EMAIL = "leaving@example.test";

/** Every table that still holds a row naming this id, except the audit trail. */
async function tablesNaming(id: string): Promise<string[]> {
  const { rows: tables } = await getPool().query<{ name: string }>(
    "select tablename as name from pg_tables where schemaname = 'public' and tablename <> 'audit_event'",
  );
  const found: string[] = [];
  for (const { name } of tables) {
    const { rows } = await getPool().query(
      `select 1 from public."${name}" as t where t::text like $1 limit 1`,
      [`%${id}%`],
    );
    if (rows.length > 0) found.push(name);
  }
  return found;
}

/** A patient with a finished visit, one tomorrow, an open intake and a session. */
async function aHistory(email: string, doctorId: string, hoursLater = 0) {
  const patientId = await aPatient();
  await updatePatientProfile(patientId, {
    fullName: "Leaving Patient",
    email,
    knownConditions: "Asthma",
  });
  const submissionId = await aSubmittedReport(patientId);
  const pastSlot = await aSlot(doctorId, 2 + hoursLater);
  const past = await bookAppointment(patientId, { slotId: pastSlot.id, submissionId });
  const { version } = await appointmentReport(doctorId, past.id);
  await reviewReport(doctorId, past.id, {}, {}, version);
  await finishConsultation(
    doctorId,
    past.id,
    {
      notes: "Rest.",
      prescription: [
        { medicine: "Sample", dose: "1", frequency: "daily", duration: "2 days" },
      ],
    },
    pastSlot.startsAt,
  );
  const nextSlot = await aSlot(doctorId, 24 + hoursLater);
  const next = await bookAppointment(patientId, { slotId: nextSlot.id });
  const draft = await startIntake(patientId, { description: "a cough", locale: "en" });
  const { token } = await login({ identifier: email, password: PASSWORD });
  return {
    patientId,
    past: past.id,
    next: next.id,
    nextSlot: nextSlot.id,
    submissionId,
    draft: draft.submissionId,
    token,
  };
}

beforeEach(async () => {
  await resetDatabase();
});

describe("removing a patient's account", () => {
  it("deletes everything about the patient and signs them out", async () => {
    const doctorId = await anApprovedDoctor();
    const mine = await aHistory(EMAIL, doctorId);

    await removePatientAccount(mine.patientId, PASSWORD);

    for (const id of [
      mine.patientId,
      mine.past,
      mine.next,
      mine.submissionId,
      mine.draft,
    ]) {
      expect(await tablesNaming(id)).toEqual([]);
    }
    expect(await sessionUser(mine.token)).toBeNull();
    await expect(login({ identifier: EMAIL, password: PASSWORD })).rejects.toMatchObject({
      code: "invalid_credentials",
    });
  });

  it("leaves another patient of the same doctor untouched", async () => {
    const doctorId = await anApprovedDoctor();
    const mine = await aHistory(EMAIL, doctorId);
    const other = await aHistory("staying@example.test", doctorId, 3);

    await removePatientAccount(mine.patientId, PASSWORD);

    expect(await sessionUser(other.token)).toMatchObject({ id: other.patientId });
    const report = await appointmentReport(doctorId, other.past);
    expect(JSON.stringify(report.content)).toContain("cough");
    const kept = await db.select().from(appointment);
    expect(kept.map((row) => row.id).sort()).toEqual([other.past, other.next].sort());
  });

  it("tells the doctor of a coming visit and frees the time", async () => {
    const doctorId = await anApprovedDoctor();
    const mine = await aHistory(EMAIL, doctorId);
    await db.delete(notification);

    await removePatientAccount(mine.patientId, PASSWORD);

    const notices = await db.select().from(notification);
    expect(notices).toMatchObject([
      { userId: doctorId, kind: "patient_removed", appointmentId: null },
    ]);
    expect((await freeSlots(doctorId)).map((slot) => slot.id)).toContain(mine.nextSlot);
  });

  it("tells the doctor when the call is already under way", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId, 1);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() - 5 * 60_000) })
      .where(eq(appointment.id, id));
    await db.delete(notification);
    await removePatientAccount(patientId, PASSWORD);
    expect(await db.select().from(notification)).toMatchObject([
      { userId: doctorId, kind: "patient_removed" },
    ]);
  });

  it("records that it happened without saying who the person was", async () => {
    const patientId = await aPatient();
    await removePatientAccount(patientId, PASSWORD);
    const events = await db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.action, "account.removed"));
    expect(events).toMatchObject([
      { actorType: "patient", actorId: patientId, subjectId: patientId, metadata: {} },
    ]);
  });

  it("lets the same e-mail register again, with nothing from before", async () => {
    const doctorId = await anApprovedDoctor();
    const mine = await aHistory(EMAIL, doctorId);
    await removePatientAccount(mine.patientId, PASSWORD);
    const { userId } = await registerPatient({
      fullName: "Back Again",
      email: EMAIL,
      password: PASSWORD,
      locale: "en",
    });
    expect(userId).not.toBe(mine.patientId);
    expect(await db.$count(appointment, eq(appointment.patientId, userId))).toBe(0);
  });

  it("needs the right password, and stops guessing", async () => {
    stopTheClock();
    const patientId = await aPatient();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(removePatientAccount(patientId, "not it")).rejects.toMatchObject({
        code: "wrong_password",
        status: 403,
      });
    }
    await expect(removePatientAccount(patientId, PASSWORD)).rejects.toMatchObject({
      code: "rate_limited_later",
    });
    await db.delete(rateLimit);
    await removePatientAccount(patientId, PASSWORD);
  });

  it("never removes a doctor or an administrator", async () => {
    const doctorId = await anApprovedDoctor();
    await expect(removePatientAccount(doctorId, PASSWORD)).rejects.toMatchObject({
      code: "not_found",
    });
    expect(
      await db.$count(
        userAccount,
        and(eq(userAccount.id, doctorId), eq(userAccount.active, true)),
      ),
    ).toBe(1);
  });
});
