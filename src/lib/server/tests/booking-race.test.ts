import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, getPool } from "@/db/client";
import { appointment, reportVersion, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { FakePaymentProvider } from "@/packages/payments";
import { decideDoctor, setPatientActive } from "../admin";
import {
  attachReport,
  bookAppointment,
  cancelAppointment,
  markMissed,
  rescheduleAppointment,
} from "../appointments";
import { grantConsent } from "../consent";
import { finishConsultation, reissuePrescription } from "../consultation";
import { startIntake } from "../intake";
import { confirmPayment, startPayment } from "../payment";
import { saveReport } from "../reports";
import { reviewReport } from "../review";
import {
  aPatient,
  aSlot,
  aSubmittedReport,
  anAdmin,
  anApprovedDoctor,
  describeFor,
  overlapping,
  stoppedAt,
} from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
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

describe("work on a patient's visit or answers while their account is being removed", () => {
  const ITEM = {
    medicine: "Syrup",
    dose: "5 ml",
    frequency: "Twice",
    duration: "3 days",
  };

  /** A booked visit, the people in it, and a time counted in minutes from its start. */
  const aVisit = async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const at = (minutes: number) => new Date(slot.startsAt.getTime() + minutes * 60_000);
    return { patientId, doctorId, id, at };
  };

  const cases: Record<
    string,
    () => Promise<{ patientId: string; work: () => Promise<unknown> }>
  > = {
    "sending answers to a visit": async () => {
      const { patientId, id } = await aVisit();
      const submissionId = await aSubmittedReport(patientId);
      return { patientId, work: () => attachReport(patientId, id, submissionId) };
    },
    "saving the summary": async () => {
      const patientId = await aPatient();
      const submissionId = await aSubmittedReport(patientId);
      return { patientId, work: () => saveReport(patientId, submissionId, {}, null) };
    },
    "starting the answers": async () => {
      const patientId = await aPatient();
      await grantConsent(patientId, { locale: "en" });
      const input = { description: "I have a cough for 2 days.", locale: "en" };
      return { patientId, work: () => startIntake(patientId, input) };
    },
    "a cancelled visit": async () => {
      const { patientId, doctorId, id } = await aVisit();
      const doctor = { id: doctorId, role: "doctor" as const };
      return { patientId, work: () => cancelAppointment(doctor, id) };
    },
    "a visit marked as missed": async () => {
      const { patientId, doctorId, id, at } = await aVisit();
      return { patientId, work: () => markMissed(doctorId, id, at(60)) };
    },
    "a finished visit": async () => {
      const { patientId, doctorId, id, at } = await aVisit();
      const input = { notes: "Seen.", prescription: [ITEM] };
      return { patientId, work: () => finishConsultation(doctorId, id, input, at(5)) };
    },
    "a corrected prescription": async () => {
      const { patientId, doctorId, id, at } = await aVisit();
      await finishConsultation(doctorId, id, { notes: "Seen." }, at(5));
      return { patientId, work: () => reissuePrescription(doctorId, id, [ITEM]) };
    },
    "a reviewed report": async () => {
      const { patientId, doctorId, id } = await aVisit();
      await describeFor(patientId, id);
      return { patientId, work: () => reviewReport(doctorId, id, {}) };
    },
    "a settled payment": async () => {
      vi.stubEnv("PAYMENT_PROVIDER", "fake");
      const { patientId, id } = await aVisit();
      const provider = new FakePaymentProvider();
      const { reference } = await startPayment(patientId, id, provider);
      return { patientId, work: () => confirmPayment(patientId, reference, provider) };
    },
    "a time taken from the patient, who had not paid": async () => {
      vi.stubEnv("PAYMENT_PROVIDER", "fake");
      const patientId = await aPatient();
      const slot = await aSlot(await anApprovedDoctor());
      await bookAppointment(patientId, { slotId: slot.id });
      const other = await aPatient();
      const later = new Date(Date.now() + 16 * 60_000);
      return {
        patientId,
        work: () => bookAppointment(other, { slotId: slot.id }, later),
      };
    },
    "a suspended doctor": async () => {
      const { patientId, doctorId } = await aVisit();
      const admin = await anAdmin();
      return { patientId, work: () => decideDoctor(admin, doctorId, "suspended") };
    },
  };

  /** What `removePatientAccount` holds, in its order. */
  const HELD = [
    "user_account where id = $1",
    "appointment where patient_id = $1",
    "payment where appointment_id in (select id from appointment where patient_id = $1)",
    "symptom_submission where patient_id = $1",
    "consent_record where patient_id = $1",
  ];

  // The work begins when the removal holds the account, or the account and the visits.
  const moments = Object.keys(cases).flatMap((name) =>
    [1, 2].map((already) => [name, already] as const),
  );

  it.each(moments)(
    "%s waits, with %i held, instead of a deadlock",
    async (name, already) => {
      const { patientId, work } = await cases[name]!();
      const removal = await getPool().connect();
      const hold = async (rows: string[]) => {
        for (const row of rows) {
          await removal.query(`select 1 from ${row} for update`, [patientId]);
        }
      };
      try {
        await removal.query("begin");
        await hold(HELD.slice(0, already));
        const running = work();
        running.catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 300));
        await hold(HELD.slice(already));
        await removal.query("commit");
        await running;
      } finally {
        await removal.query("rollback");
        removal.release();
      }
    },
  );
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

describe("a booking that meets the doctor's own cancel of the visit in that time", () => {
  it("is refused, because the time went with the visit", async () => {
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { id } = await bookAppointment(await aPatient(), { slotId: slot.id });
    const other = await aPatient();
    const [cancelled, booked] = await overlapping(
      () => cancelAppointment({ id: doctorId, role: "doctor" }, id),
      () => bookAppointment(other, { slotId: slot.id }),
    );
    expect(cancelled!.status).toBe("fulfilled");
    expect(booked).toMatchObject({
      status: "rejected",
      reason: { code: "slot_not_found" },
    });
    expect(await statusesOf(other)).toEqual([]);
  });
});

describe("a review that meets the end of its visit at the same moment", () => {
  const ends: [
    string,
    (visit: { doctorId: string; id: string; end: Date }) => Promise<void>,
  ][] = [
    [
      "cancelled",
      ({ doctorId, id }) => cancelAppointment({ id: doctorId, role: "doctor" }, id),
    ],
    ["missed", ({ doctorId, id, end }) => markMissed(doctorId, id, end)],
  ];

  it.each(ends)("is refused when the visit was just %s", async (status, finish) => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const submissionId = await describeFor(patientId, id);
    const end = new Date(slot.startsAt.getTime() + 60 * 60_000);

    const [ended, reviewed] = await overlapping(
      () => finish({ doctorId, id, end }),
      () => reviewReport(doctorId, id, {}),
    );

    expect(ended!.status).toBe("fulfilled");
    expect(reviewed).toMatchObject({
      status: "rejected",
      reason: { code: "not_confirmed" },
    });
    const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
    expect(visit).toMatchObject({ status, reviewedAt: null });
    // The doctor's version is not kept either.
    const versions = await db
      .select({ kind: reportVersion.kind })
      .from(reportVersion)
      .where(eq(reportVersion.submissionId, submissionId));
    expect(versions.map((version) => version.kind)).not.toContain("doctor");
  });
});

describe("a suspension that meets the doctor's own work on a visit", () => {
  const works: Record<
    string,
    (doctorId: string, id: string, start: Date) => Promise<void>
  > = {
    "a reviewed report": (doctorId, id) => reviewReport(doctorId, id, {}),
    "a cancelled visit": (doctorId, id) =>
      cancelAppointment({ id: doctorId, role: "doctor" }, id),
    "a finished visit": (doctorId, id, start) =>
      finishConsultation(doctorId, id, { notes: "Seen." }, start),
  };

  /** Where both are stopped half-way, so that each holds what it took before this. */
  const stops: Record<string, string> = {
    "the patient's account":
      "select 1 from user_account where id = (select patient_id from appointment where id = $1) for update",
    "the doctor's account":
      "select 1 from user_account where id = (select doctor_id from appointment where id = $1) for update",
    "the visit": "select 1 from appointment where id = $1 for update",
    "the audit log":
      "select pg_advisory_xact_lock(918273645) from appointment where id = $1",
  };

  const cases = Object.keys(works).flatMap((work) =>
    Object.keys(stops).map((stop) => [work, stop] as const),
  );

  it.each(cases)("%s never fails for it, stopped at %s", async (name, stop) => {
    const admin = await anAdmin();
    for (const suspendedFirst of [true, false]) {
      const patientId = await aPatient();
      const doctorId = await anApprovedDoctor();
      const slot = await aSlot(doctorId);
      const { id } = await bookAppointment(patientId, { slotId: slot.id });
      if (name === "a reviewed report") await describeFor(patientId, id);
      const suspend = () => decideDoctor(admin, doctorId, "suspended");
      const work = () => works[name]!(doctorId, id, slot.startsAt);

      const results = await stoppedAt(
        stops[stop]!,
        id,
        suspendedFirst ? [suspend, work] : [work, suspend],
      );

      const [suspension, done] = suspendedFirst ? results : [results[1], results[0]];
      expect(suspension).toMatchObject({ status: "fulfilled" });
      // Work that comes second finds the visit cancelled, or the doctor suspended.
      if (done!.status === "rejected") {
        const { code } = done!.reason as { code?: string };
        expect(["not_confirmed", "doctor_not_approved"]).toContain(code);
      }
      const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
      expect(visit!.status).toBe(
        name === "a finished visit" && done!.status === "fulfilled"
          ? "completed"
          : "cancelled",
      );
      expect(visit!.reviewedAt !== null).toBe(
        name === "a reviewed report" && done!.status === "fulfilled",
      );
    }
  });
});
