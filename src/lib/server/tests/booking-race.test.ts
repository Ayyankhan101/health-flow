import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import { appointment, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { decideDoctor, setPatientActive } from "../admin";
import { attachReport, bookAppointment, rescheduleAppointment } from "../appointments";
import {
  aPatient,
  aSlot,
  aSubmittedReport,
  anAdmin,
  anApprovedDoctor,
  overlapping,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

/** Starts `work` while a change that is not committed yet holds a row, then commits it. */
async function whileChanging<T>(
  statement: string,
  values: string[],
  work: () => Promise<T>,
) {
  const other = await getPool().connect();
  try {
    await other.query("begin");
    await other.query(statement, values);
    const running = work();
    running.catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 300));
    await other.query("commit");
    return running;
  } finally {
    other.release();
  }
}

const statusesOf = async (patientId: string) =>
  (
    await db
      .select({ status: appointment.status })
      .from(appointment)
      .where(eq(appointment.patientId, patientId))
  ).map((row) => row.status);

describe("answers sent while the account is being removed", () => {
  it("wait for the removal instead of blocking it in a circle", async () => {
    const patientId = await aPatient();
    const submissionId = await aSubmittedReport(patientId);
    const slot = await aSlot(await anApprovedDoctor());
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const removal = await getPool().connect();
    try {
      // The locks of `removePatientAccount`, in its order, with a send in the middle.
      await removal.query("begin");
      for (const table of [
        "user_account where id",
        "appointment where patient_id",
      ] as const) {
        await removal.query(`select 1 from ${table} = $1 for update`, [patientId]);
      }
      const sending = attachReport(patientId, id, submissionId);
      sending.catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 300));
      await removal.query("select 1 from symptom_submission where id = $1 for update", [
        submissionId,
      ]);
      await removal.query("commit");
      await expect(sending).resolves.toBeUndefined();
    } finally {
      await removal.query("rollback");
      removal.release();
    }
  });
});

describe("a booking that meets a suspension or a deactivation at the same moment", () => {
  it("is refused when the doctor is suspended just before it commits", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    await expect(
      whileChanging(
        "update doctor_profile set status = 'suspended' where user_id = $1",
        [doctorId],
        () => bookAppointment(patientId, { slotId: slot.id }),
      ),
    ).rejects.toMatchObject({ code: "doctor_not_approved" });
    expect(await statusesOf(patientId)).toEqual([]);
  });

  it("is refused when the patient is deactivated just before it commits", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    await expect(
      whileChanging(
        "update user_account set active = false where id = $1",
        [patientId],
        () => bookAppointment(patientId, { slotId: slot.id }),
      ),
    ).rejects.toMatchObject({ code: "account_disabled" });
    expect(await statusesOf(patientId)).toEqual([]);
  });

  it("is cancelled by a suspension that comes while it is being made", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    const admin = await anAdmin();
    const results = await overlapping(
      () => bookAppointment(patientId, { slotId: slot.id }),
      () => decideDoctor(admin, doctorId, "suspended"),
    );
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"]);
    // The booking is never left standing with a doctor who may not consult.
    expect(await statusesOf(patientId)).toEqual(["cancelled"]);
  });

  it("is cancelled by a deactivation that comes while it is being made", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    const admin = await anAdmin();
    const results = await overlapping(
      () => bookAppointment(patientId, { slotId: slot.id }),
      () => setPatientActive(admin, patientId, false),
    );
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"]);
    expect(await statusesOf(patientId)).toEqual(["cancelled"]);
    const [account] = await db
      .select()
      .from(userAccount)
      .where(eq(userAccount.id, patientId));
    expect(account!.active).toBe(false);
  });

  it("does not move a visit to a doctor suspended at that moment, nor for a deactivated patient", async () => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const first = await aSlot(doctorId, 48);
    const { id } = await bookAppointment(patientId, { slotId: first.id });
    const later = await aSlot(doctorId, 72);
    await expect(
      whileChanging(
        "update doctor_profile set status = 'suspended' where user_id = $1",
        [doctorId],
        () => rescheduleAppointment(patientId, id, later.id),
      ),
    ).rejects.toMatchObject({ code: "doctor_not_approved" });

    await db
      .update(userAccount)
      .set({ active: true })
      .where(eq(userAccount.id, patientId));
    await expect(
      whileChanging(
        "update user_account set active = false where id = $1",
        [patientId],
        () => rescheduleAppointment(patientId, id, later.id),
      ),
    ).rejects.toMatchObject({ code: "account_disabled" });
  });

  it("never deadlocks with a suspension, however the two interleave", async () => {
    const admin = await anAdmin();
    for (let round = 0; round < 4; round += 1) {
      const doctorId = await anApprovedDoctor();
      const patientId = await aPatient();
      const slot = await aSlot(doctorId);
      const results = await Promise.allSettled([
        bookAppointment(patientId, { slotId: slot.id }),
        decideDoctor(admin, doctorId, "suspended"),
        setPatientActive(admin, patientId, false),
      ]);
      for (const result of results) {
        if (result.status === "rejected") {
          const code = (result.reason as { code?: string }).code;
          expect(["doctor_not_approved", "account_disabled"]).toContain(code);
        }
      }
      expect(await statusesOf(patientId)).not.toContain("confirmed");
    }
  });
});
