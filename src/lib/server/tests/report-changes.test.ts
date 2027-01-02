/** What a patient's change to a finished summary does, before and after sending it. */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { appointment, reportVersion, symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { encryptString } from "@/lib/crypto";
import type { LlmProvider } from "@/packages/llm";
import { attachReport, bookAppointment, cancelAppointment } from "../appointments";
import { grantConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { listNotifications } from "../notifications";
import { healthRecord } from "../records";
import { patientReport, reportHolder, saveReport } from "../reports";
import { reviewReport } from "../review";
import { aPatient, aSlot, aSubmittedReport, anApprovedDoctor, payFor } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

async function aSentReport() {
  const patientId = await aPatient();
  const doctorId = await anApprovedDoctor({ fullName: "Dr Bilal" });
  const submissionId = await aSubmittedReport(patientId);
  const slot = await aSlot(doctorId);
  const { id } = await bookAppointment(patientId, { slotId: slot.id });
  await attachReport(patientId, id, submissionId);
  return { patientId, doctorId, submissionId, id };
}

const changeNotices = async (doctorId: string) =>
  (await listNotifications(doctorId)).filter((entry) => entry.kind === "report_changed");

describe("the warning check when a summary is saved", () => {
  it("reads every line, not only the ones that were changed", async () => {
    const patientId = await aPatient();
    await grantConsent(patientId, { locale: "en" });
    // The patient's own words match no rule; the English line made from them does.
    const words = "ulti do din se";
    const model: LlmProvider = {
      id: "stub",
      extract: async () => ({
        intent: "answer",
        updates: [
          { slot: "chief_complaint", value: "Vomiting for two days", quote: words },
        ],
      }),
    };
    let draft = await startIntake(
      patientId,
      { description: words, locale: "roman_ur" },
      model,
    );
    expect(draft.redFlag?.ruleId).toBe("persistent_vomiting");
    while (draft.question) {
      draft = await answerFollowUp(patientId, draft.submissionId, { skip: true });
    }
    // As a draft from before the intake itself read those lines: without the warning.
    const { content: older } = await patientReport(patientId, draft.submissionId);
    await db
      .update(symptomSubmission)
      .set({ redFlagRuleId: null })
      .where(eq(symptomSubmission.id, draft.submissionId));
    await db
      .update(reportVersion)
      .set({ contentCipher: encryptString(JSON.stringify({ ...older, redFlag: null })) })
      .where(eq(reportVersion.submissionId, draft.submissionId));

    const saved = await saveReport(patientId, draft.submissionId, { severity: "4" });
    expect(saved.content.redFlag?.ruleId).toBe("persistent_vomiting");
    const { content } = await patientReport(patientId, draft.submissionId);
    expect(content.redFlag?.ruleId).toBe("persistent_vomiting");
  });

  it("is not silenced by a No on an earlier line", async () => {
    const patientId = await aPatient();
    await grantConsent(patientId, { locale: "en" });
    let draft = await startIntake(patientId, {
      description: "I have a cough for 2 days, it is 3/10. No allergies.",
      locale: "en",
      specialty: "General Physician",
    });
    while (draft.question) {
      draft = await answerFollowUp(patientId, draft.submissionId, { text: "No" });
    }
    expect(draft.redFlag).toBeNull();
    const saved = await saveReport(patientId, draft.submissionId, {
      gp_better_or_worse: "I get chest pain when I climb stairs",
    });
    expect(saved.content.redFlag).toEqual({
      ruleId: "chest_pain",
      severity: "emergency",
    });
  });
});

describe("telling the doctor that a sent summary changed", () => {
  it("happens for each save that changes a line, and for no other", async () => {
    const { patientId, doctorId, submissionId, id } = await aSentReport();
    await saveReport(patientId, submissionId, {});
    expect(await changeNotices(doctorId)).toEqual([]);
    await saveReport(patientId, submissionId, { duration: "5 days" });
    expect(await changeNotices(doctorId)).toMatchObject([{ appointmentId: id }]);
  });

  it("does not happen when no visit holds it any more", async () => {
    const { patientId, doctorId, submissionId, id } = await aSentReport();
    await cancelAppointment({ id: patientId, role: "patient" }, id);
    await saveReport(patientId, submissionId, { duration: "5 days" });
    expect(await changeNotices(doctorId)).toEqual([]);
  });

  it("waits until the visit is paid, because the doctor cannot open it before", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, doctorId, submissionId, id } = await aSentReport();
    await saveReport(patientId, submissionId, { duration: "5 days" });
    expect(await changeNotices(doctorId)).toEqual([]);
    await payFor(patientId, id);
    await saveReport(patientId, submissionId, { duration: "6 days" });
    expect(await changeNotices(doctorId)).toHaveLength(1);
  });
});

describe("who has the summary", () => {
  it("is nobody, then the doctor it was sent to, until they have checked it", async () => {
    const patientId = await aPatient();
    const unsent = await aSubmittedReport(patientId);
    expect(await reportHolder(patientId, unsent)).toEqual({
      appointmentId: null,
      doctorName: null,
      sent: false,
      awaitsPayment: false,
      canPay: false,
      reviewed: false,
    });

    const sent = await aSentReport();
    const holder = () => reportHolder(sent.patientId, sent.submissionId);
    expect(await holder()).toEqual({
      appointmentId: sent.id,
      doctorName: "Dr Bilal",
      sent: true,
      awaitsPayment: false,
      canPay: false,
      reviewed: false,
    });
    await reviewReport(sent.doctorId, sent.id, {});
    expect(await holder()).toMatchObject({ reviewed: true });
  });

  it("says so while the doctor cannot open it, because the visit is not paid", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, submissionId, id } = await aSentReport();
    const inTheRecord = async () => (await healthRecord(patientId)).intakes[0];
    const theVisit = async () => (await healthRecord(patientId)).appointments[0];
    expect(await reportHolder(patientId, submissionId)).toMatchObject({
      doctorName: "Dr Bilal",
      awaitsPayment: true,
    });
    expect(await inTheRecord()).toMatchObject({ sent: true, awaitsPayment: true });
    expect(await theVisit()).toMatchObject({ hasReport: true, awaitsPayment: true });
    await payFor(patientId, id);
    expect(await reportHolder(patientId, submissionId)).toMatchObject({
      awaitsPayment: false,
    });
    expect(await inTheRecord()).toMatchObject({ sent: true, awaitsPayment: false });
    expect(await theVisit()).toMatchObject({ hasReport: true, awaitsPayment: false });
  });

  it("offers to pay for that visit only until its time is over", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const { patientId, submissionId, id } = await aSentReport();
    const [visit] = await db.select().from(appointment).where(eq(appointment.id, id));
    const { startsAt, durationMinutes } = visit!;
    const end = startsAt.getTime() + durationMinutes * 60_000;
    expect(
      await reportHolder(patientId, submissionId, new Date(end - 60_000)),
    ).toMatchObject({ awaitsPayment: true, canPay: true });
    // Still not sent: the doctor never could open it.
    expect(await reportHolder(patientId, submissionId, new Date(end))).toMatchObject({
      awaitsPayment: true,
      canPay: false,
    });
  });

  it("names no doctor after the visit is cancelled, but stays sent", async () => {
    const { patientId, submissionId, id } = await aSentReport();
    await cancelAppointment({ id: patientId, role: "patient" }, id);
    expect(await reportHolder(patientId, submissionId)).toEqual({
      appointmentId: null,
      doctorName: null,
      sent: true,
      awaitsPayment: false,
      canPay: false,
      reviewed: false,
    });
  });

  it("is not told to another patient", async () => {
    const { submissionId } = await aSentReport();
    expect(await reportHolder(await aPatient(), submissionId)).toMatchObject({
      appointmentId: null,
      doctorName: null,
      sent: false,
    });
  });
});
