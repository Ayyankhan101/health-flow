import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import { auditEvent, reportVersion } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { decryptString } from "@/lib/crypto";
import { bookAppointment } from "../appointments";
import { grantConsent } from "../consent";
import { finishConsultation } from "../consultation";
import { startIntake } from "../intake";
import { healthRecord, patientHistory } from "../records";
import { patientReport, saveReport, type ReportContent } from "../reports";
import { appointmentReport, reviewReport } from "../review";
import { aPatient, aSlot, anApprovedDoctor } from "./fixtures";

const REASON = "Patient reports chest pain";
const VALUE = "3 days on questioning";

beforeEach(async () => {
  await resetDatabase();
});

async function aVisit() {
  const patientId = await aPatient();
  const doctorId = await anApprovedDoctor();
  await grantConsent(patientId, { locale: "en" });
  const { submissionId } = await startIntake(patientId, {
    description:
      "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
    locale: "en",
  });
  await saveReport(patientId, submissionId, {});
  const slot = await aSlot(doctorId);
  const { id } = await bookAppointment(patientId, { slotId: slot.id, submissionId });
  return { id, patientId, doctorId, submissionId, startsAt: slot.startsAt };
}

async function versions(submissionId: string): Promise<ReportContent[]> {
  const rows = await db
    .select()
    .from(reportVersion)
    .where(eq(reportVersion.submissionId, submissionId))
    .orderBy(asc(reportVersion.version));
  return rows.map((row) => JSON.parse(decryptString(row.contentCipher)));
}

/**
 * Starts two saves so that both are in flight at once: the audit lock is held, so
 * the first stops just before committing while the second starts.
 */
async function overlapping(first: () => Promise<void>, second: () => Promise<void>) {
  const gate = await getPool().connect();
  const pause = () => new Promise((resolve) => setTimeout(resolve, 300));
  try {
    await gate.query("begin");
    await gate.query("select pg_advisory_xact_lock(918273645)");
    const a = first();
    a.catch(() => {});
    await pause();
    const b = second();
    b.catch(() => {});
    await pause();
    await gate.query("commit");
    return await Promise.allSettled([a, b]);
  } finally {
    gate.release();
  }
}

const line = (content: ReportContent, slot: string) =>
  content.items.find((item) => item.slot === slot)!;

describe("a doctor's correction to a report", () => {
  it("is refused without a reason, and nothing is written", async () => {
    const { id, doctorId, submissionId } = await aVisit();
    const before = (await versions(submissionId)).length;
    for (const reasons of [undefined, { duration: "   " }]) {
      await expect(
        reviewReport(doctorId, id, { duration: VALUE }, reasons),
      ).rejects.toMatchObject({ code: "reason_required" });
    }
    expect(await versions(submissionId)).toHaveLength(before);
  });

  it("refuses the whole save when one reason is missing or too long", async () => {
    const { id, doctorId, submissionId } = await aVisit();
    const before = await versions(submissionId);
    const edits = { duration: VALUE, severity: "4" };
    await expect(
      reviewReport(doctorId, id, edits, { duration: REASON }),
    ).rejects.toMatchObject({ code: "reason_required" });
    await expect(
      reviewReport(doctorId, id, edits, { duration: REASON, severity: "x".repeat(501) }),
    ).rejects.toMatchObject({ code: "answer_too_long" });
    expect(await versions(submissionId)).toEqual(before);
  });

  it("records each step when a line is cleared and filled again", async () => {
    const { id, doctorId, submissionId } = await aVisit();
    await reviewReport(doctorId, id, { duration: "" }, { duration: "not known" });
    await reviewReport(doctorId, id, { duration: VALUE }, { duration: "asked again" });
    const [cleared, filled] = (await versions(submissionId)).slice(-2);
    expect(line(cleared!, "duration").correction?.reason).toBe("not known");
    expect(line(filled!, "duration").correction).toEqual({
      from: null,
      reason: "asked again",
    });
  });

  it("is refused when the report changed after the doctor opened it", async () => {
    const { id, patientId, doctorId, submissionId } = await aVisit();
    const opened = (await appointmentReport(doctorId, id)).version;
    await saveReport(patientId, submissionId, { duration: "5 days" });
    await expect(reviewReport(doctorId, id, {}, {}, opened)).rejects.toMatchObject({
      code: "report_changed",
    });
    const current = (await appointmentReport(doctorId, id)).version;
    await reviewReport(doctorId, id, {}, {}, current);
  });

  it("keeps the old value and the reason, leaving the earlier version alone", async () => {
    const { id, doctorId, submissionId } = await aVisit();
    const before = (await versions(submissionId)).at(-1)!;
    await reviewReport(doctorId, id, { duration: VALUE }, { duration: ` ${REASON} ` });
    const all = await versions(submissionId);
    expect(line(all.at(-1)!, "duration").correction).toEqual({
      from: line(before, "duration").value,
      reason: REASON,
    });
    expect(all.at(-2)).toEqual(before);
    // A reason is not something the patient said, so it raises no warning.
    expect(all.at(-1)!.redFlag).toEqual(before.redFlag);
  });

  it("needs no reason when nothing changes, and survives a later correction", async () => {
    const { id, doctorId, submissionId } = await aVisit();
    await reviewReport(doctorId, id, {});
    await reviewReport(doctorId, id, { duration: VALUE }, { duration: REASON });
    await reviewReport(
      doctorId,
      id,
      { duration: VALUE, severity: "4" },
      { severity: "b" },
    );
    const latest = (await versions(submissionId)).at(-1)!;
    expect(line(latest, "duration").correction?.reason).toBe(REASON);
    expect(line(latest, "severity").correction?.reason).toBe("b");
  });

  it("is audited by line name only", async () => {
    const { id, doctorId } = await aVisit();
    await reviewReport(doctorId, id, { duration: VALUE }, { duration: REASON });
    const reviewed = (await db.select().from(auditEvent)).find(
      (event) => event.action === "report.reviewed",
    )!;
    expect(reviewed.metadata).toMatchObject({ corrected: ["duration"] });
    const stored = JSON.stringify(reviewed.metadata);
    expect(stored).not.toContain(REASON);
    expect(stored).not.toContain(VALUE);
  });

  it("is shown to the doctor and not sent to the patient", async () => {
    const { id, patientId, doctorId, submissionId, startsAt } = await aVisit();
    await reviewReport(doctorId, id, { duration: VALUE }, { duration: REASON });
    await finishConsultation(doctorId, id, { notes: "Seen." }, startsAt);
    const seen = await appointmentReport(doctorId, id);
    expect(line(seen.content, "duration").correction?.reason).toBe(REASON);

    for (const view of [
      await patientReport(patientId, submissionId),
      await healthRecord(patientId),
      await patientHistory(doctorId, patientId),
    ]) {
      const sent = JSON.stringify(view);
      expect(sent).toContain(VALUE);
      expect(sent).not.toContain(REASON);
    }
  });
});

describe("a patient's save and a doctor's review at the same moment", () => {
  it("does not let the patient overwrite a review that got there first", async () => {
    const { id, patientId, doctorId, submissionId } = await aVisit();
    const [review, save] = await overlapping(
      () => reviewReport(doctorId, id, { duration: VALUE }, { duration: REASON }),
      () => saveReport(patientId, submissionId, { duration: "5 days" }),
    );
    expect(review.status).toBe("fulfilled");
    expect(save).toMatchObject({ reason: { code: "already_reviewed" } });
    expect(line((await versions(submissionId)).at(-1)!, "duration").value).toBe(VALUE);
  });

  it("does not bring back a draft discarded while the patient was saving", async () => {
    const { patientId, submissionId } = await aVisit();
    const other = await getPool().connect();
    try {
      await other.query("begin");
      await other.query(
        "update symptom_submission set status = 'discarded' where id = $1",
        [submissionId],
      );
      const save = saveReport(patientId, submissionId, { duration: "5 days" });
      save.catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 300));
      await other.query("commit");
      await expect(save).rejects.toMatchObject({ code: "not_ready" });
    } finally {
      other.release();
    }
  });

  it("does not sign off over a patient's edit that got there first", async () => {
    const { id, patientId, doctorId, submissionId } = await aVisit();
    const opened = (await appointmentReport(doctorId, id)).version;
    const [save, review] = await overlapping(
      () => saveReport(patientId, submissionId, { duration: "5 days" }),
      () => reviewReport(doctorId, id, {}, {}, opened),
    );
    expect(save.status).toBe("fulfilled");
    expect(review).toMatchObject({ reason: { code: "report_changed" } });
    expect(line((await versions(submissionId)).at(-1)!, "duration").value).toBe("5 days");
  });
});
