import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db, getPool } from "@/db/client";
import {
  appointment,
  availabilitySlot,
  callSignal,
  consultationNote,
  payment,
  prescription,
  reportVersion,
  userAccount,
} from "@/db/schema";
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
import { callAccess, sendSignal } from "../call";
import { grantConsent } from "../consent";
import { correctNote, finishConsultation, reissuePrescription } from "../consultation";
import { removeSlot } from "../doctors";
import { answerFollowUp, changeAnswer, removeDraft, startIntake } from "../intake";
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
  hoursFromNow,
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

  const aDraft = async (description: string) => {
    const patientId = await aPatient();
    await grantConsent(patientId, { locale: "en" });
    const draft = await startIntake(patientId, { description, locale: "en" });
    return { patientId, draft };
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
    "answering a question": async () => {
      const { patientId, draft } = await aDraft("I have a cough for 2 days.");
      const answer = { text: "It is 3/10.", question: draft.question!.id };
      return {
        patientId,
        work: () => answerFollowUp(patientId, draft.submissionId, answer),
      };
    },
    "taking an answer back": async () => {
      const { patientId, draft } = await aDraft("I have a cough for 2 days.");
      return {
        patientId,
        work: () => changeAnswer(patientId, draft.submissionId, "duration"),
      };
    },
    "removing the answers": async () => {
      const { patientId, draft } = await aDraft("I have a cough for 2 days.");
      return { patientId, work: () => removeDraft(patientId, draft.submissionId) };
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
    "a corrected note": async () => {
      const { patientId, doctorId, id, at } = await aVisit();
      await finishConsultation(doctorId, id, { notes: "Seen." }, at(5));
      return { patientId, work: () => correctNote(doctorId, id, { notes: "Again." }) };
    },
    "a call message from the patient": async () => {
      const { patientId, id, at } = await aVisit();
      const patient = { id: patientId, role: "patient" as const };
      return { patientId, work: () => sendSignal(patient, id, { kind: "leave" }, at(5)) };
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
    "slot_value where submission_id in (select id from symptom_submission where patient_id = $1)",
    "symptom_submission where patient_id = $1",
    "consent_record where patient_id = $1",
  ];

  // The work begins when the removal holds the account, the visits too, or all that comes
  // before the answers themselves.
  const moments = Object.keys(cases).flatMap((name) =>
    [1, 2, 4].map((already) => [name, already] as const),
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

describe("a free time taken off the list while a patient takes it", () => {
  const timesOf = (doctorId: string) =>
    db.select().from(availabilitySlot).where(eq(availabilitySlot.doctorId, doctorId));

  /** Both ways into a time: a new visit, and one moved from another time. */
  const ways: Record<
    string,
    (
      patientId: string,
      doctorId: string,
      slotId: string,
    ) => Promise<() => Promise<unknown>>
  > = {
    booked: async (patientId, _doctorId, slotId) => () =>
      bookAppointment(patientId, { slotId }),
    "moved into": async (patientId, doctorId, slotId) => {
      const { id } = await bookAppointment(patientId, {
        slotId: (await aSlot(doctorId, 72)).id,
      });
      return () => rescheduleAppointment(patientId, id, slotId);
    },
  };

  it.each(Object.keys(ways))("stays when it is being %s", async (way) => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    const take = await ways[way]!(patientId, doctorId, slot.id);
    const [taken, removed] = await overlapping(take, () => removeSlot(doctorId, slot.id));
    expect(taken!.status).toBe("fulfilled");
    expect(removed).toMatchObject({
      status: "rejected",
      reason: { code: "slot_booked" },
    });
    expect((await timesOf(doctorId)).map((time) => time.id)).toContain(slot.id);
  });

  it.each(Object.keys(ways))("cannot be %s once it is going", async (way) => {
    const doctorId = await anApprovedDoctor();
    const patientId = await aPatient();
    const slot = await aSlot(doctorId);
    const take = await ways[way]!(patientId, doctorId, slot.id);
    await expect(
      whileChanging("delete from availability_slot where id = $1", [slot.id], take),
    ).rejects.toMatchObject({ code: "slot_not_found" });
    const visits = await db
      .select()
      .from(appointment)
      .where(eq(appointment.startsAt, slot.startsAt));
    expect(visits).toEqual([]);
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

describe("a doctor suspended while they write on a visit that has begun", () => {
  // The suspension cancels the visits still to come and leaves this one, so nothing but
  // the doctor's standing can refuse the work.
  const works: Record<string, (doctorId: string, id: string) => Promise<void>> = {
    "a review": (doctorId, id) => reviewReport(doctorId, id, {}),
    "the end of the visit": (doctorId, id) =>
      finishConsultation(doctorId, id, { notes: "Seen." }),
    "a visit marked as missed": (doctorId, id) =>
      markMissed(doctorId, id, hoursFromNow(1)),
    "a corrected note": (doctorId, id) => correctNote(doctorId, id, { notes: "Again." }),
    "a new prescription": (doctorId, id) =>
      reissuePrescription(doctorId, id, [
        { medicine: "Syrup", dose: "5 ml", frequency: "Twice", duration: "3 days" },
      ]),
  };

  it.each(Object.keys(works))("%s is refused", async (name) => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const { id } = await bookAppointment(patientId, {
      slotId: (await aSlot(doctorId)).id,
    });
    if (name === "a review") await describeFor(patientId, id);
    await db
      .update(appointment)
      .set({ startsAt: new Date(Date.now() - 60_000) })
      .where(eq(appointment.id, id));
    if (name === "a corrected note" || name === "a new prescription") {
      await finishConsultation(doctorId, id, { notes: "Seen." });
    }
    const written = async () => ({
      visit: await db.select().from(appointment).where(eq(appointment.id, id)),
      notes: await db.select().from(consultationNote),
      prescriptions: await db.select().from(prescription),
      reports: await db.select().from(reportVersion),
    });
    const before = await written();
    await expect(
      whileChanging(
        "update doctor_profile set status = 'suspended' where user_id = $1",
        [doctorId],
        () => works[name]!(doctorId, id),
      ),
    ).rejects.toMatchObject({ code: "doctor_not_approved" });
    expect(await written()).toEqual(before);
  });
});

describe("a payment started for a visit that is just being removed", () => {
  it("says that the visit is gone", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const patientId = await aPatient();
    const slot = await aSlot(await anApprovedDoctor());
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await expect(
      whileChanging("delete from appointment where id = $1", [id], () =>
        startPayment(patientId, id, new FakePaymentProvider()),
      ),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("a payment started while the visit changes", () => {
  it.each([
    ["status = 'cancelled'", "not_confirmed"],
    ["paid_at = now()", "already_paid"],
    ["starts_at = now() - interval '1 day'", "call_over"],
  ])("opens no checkout for a visit with %s", async (change, code) => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const patientId = await aPatient();
    const slot = await aSlot(await anApprovedDoctor());
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await expect(
      whileChanging(`update appointment set ${change} where id = $1`, [id], () =>
        startPayment(patientId, id, new FakePaymentProvider()),
      ),
    ).rejects.toMatchObject({ code });
    expect(await db.$count(payment)).toBe(0);
  });
});

describe("two corrections of one note at the same moment", () => {
  it("are both kept, one after the other", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    await finishConsultation(doctorId, id, { notes: "Seen." }, slot.startsAt);
    const results = await overlapping(
      () => correctNote(doctorId, id, { notes: "First." }),
      () => correctNote(doctorId, id, { notes: "Second." }),
    );
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "fulfilled"]);
    const notes = await db.select().from(consultationNote);
    expect(notes.map((note) => note.version).sort()).toEqual([1, 2, 3]);
  });
});

describe("a call while the patient's account is being removed", () => {
  /** Stops `work` where it first needs `table`, removes the patient, then lets it go on. */
  async function removedAt(
    table: string,
    patientId: string,
    work: () => Promise<unknown>,
  ) {
    const removal = await getPool().connect();
    try {
      await removal.query("begin");
      await removal.query(`lock table ${table} in access exclusive mode`);
      const running = work();
      running.catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 300));
      await removal.query("delete from appointment where patient_id = $1", [patientId]);
      await removal.query("delete from user_account where id = $1", [patientId]);
      await removal.query("commit");
      return await running;
    } finally {
      await removal.query("rollback");
      removal.release();
    }
  }

  const aCall = async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const { id } = await bookAppointment(patientId, { slotId: slot.id });
    const doctor = { id: doctorId, role: "doctor" as const };
    return { patientId, doctor, id, now: slot.startsAt };
  };

  it("says that the visit is gone when the other person cannot be found", async () => {
    const { patientId, doctor, id, now } = await aCall();
    await expect(
      removedAt("doctor_profile", patientId, () => callAccess(doctor, id, now)),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("says so when a message comes too late, and keeps nothing of it", async () => {
    const { patientId, doctor, id, now } = await aCall();
    await expect(
      removedAt("rate_limit", patientId, () =>
        sendSignal(doctor, id, { kind: "leave" }, now),
      ),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(await db.select().from(callSignal)).toEqual([]);
  });
});
