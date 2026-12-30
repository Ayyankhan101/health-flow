import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db, getPool } from "@/db/client";
import { slotValue, symptomSubmission, utterance } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import type { LlmProvider } from "@/packages/llm";
import { attachReport, bookAppointment } from "../appointments";
import { grantConsent, withdrawConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { saveReport } from "../reports";
import { aPatient, aSlot, anApprovedDoctor, aSubmittedReport } from "./fixtures";

beforeEach(async () => {
  await resetDatabase();
});

/**
 * Starts `work` while a withdrawal of the patient's consent is under way but not yet
 * committed, so the work's first look at the consent still sees it, as it would for
 * a withdrawal that arrives while the AI reads. Both then finish.
 */
async function whileWithdrawing<T>(patientId: string, work: () => Promise<T>) {
  const other = await getPool().connect();
  try {
    await other.query("begin");
    await other.query(
      "update consent_record set withdrawn_at = now() where patient_id = $1 and withdrawn_at is null",
      [patientId],
    );
    const running = work();
    running.catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, 300));
    await other.query("commit");
    return running;
  } finally {
    other.release();
  }
}

const words = (submissionId: string) =>
  db.$count(utterance, eq(utterance.submissionId, submissionId));

/** A model that withdraws the patient's consent while it is "reading", then answers. */
const withdrawsWhileReading = (patientId: string): LlmProvider => ({
  id: "withdrawing",
  extract: async () => {
    await withdrawConsent(patientId);
    return {
      intent: "answer",
      updates: [{ slot: "chief_complaint", value: "Cough", quote: "a cough" }],
    };
  },
});

async function aPatientWhoConsented() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

describe("consent taken back while the AI reads", () => {
  it("stores no words of a new intake", async () => {
    const patientId = await aPatientWhoConsented();
    await expect(
      startIntake(
        patientId,
        { description: "I have a cough", locale: "en" },
        withdrawsWhileReading(patientId),
      ),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect(await db.$count(symptomSubmission)).toBe(0);
    expect(await db.$count(utterance)).toBe(0);
  });

  it("stores no answer to a follow-up question", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await startIntake(patientId, {
      description: "I have a cough",
      locale: "en",
    });
    const before = [await words(submissionId), await db.$count(slotValue)];
    await expect(
      answerFollowUp(
        patientId,
        submissionId,
        { text: "two weeks" },
        withdrawsWhileReading(patientId),
      ),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect([await words(submissionId), await db.$count(slotValue)]).toEqual(before);
  });

  it("refuses a new intake whose transaction began before the withdrawal was seen", async () => {
    const patientId = await aPatientWhoConsented();
    await expect(
      whileWithdrawing(patientId, () =>
        startIntake(patientId, { description: "I have a cough", locale: "en" }),
      ),
    ).rejects.toMatchObject({ code: "consent_required" });
    expect(await db.$count(utterance)).toBe(0);
  });

  it("does not send a saved report to a doctor", async () => {
    const patientId = await aPatientWhoConsented();
    const draft = await startIntake(patientId, {
      description:
        "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.",
      locale: "en",
    });
    await expect(
      whileWithdrawing(patientId, () => saveReport(patientId, draft.submissionId, {})),
    ).rejects.toMatchObject({ code: "consent_required" });
    const [row] = await db
      .select()
      .from(symptomSubmission)
      .where(eq(symptomSubmission.id, draft.submissionId));
    expect(row!.status).not.toBe("submitted");
  });

  it("does not hand a saved report to a visit", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const { id } = await bookAppointment(patientId, {
      slotId: (await aSlot(doctorId)).id,
    });
    const submissionId = await aSubmittedReport(patientId);
    await expect(
      whileWithdrawing(patientId, () => attachReport(patientId, id, submissionId)),
    ).rejects.toMatchObject({ code: "consent_required" });
  });

  it("does not book a visit with a saved report", async () => {
    const patientId = await aPatient();
    const doctorId = await anApprovedDoctor();
    const slot = await aSlot(doctorId);
    const submissionId = await aSubmittedReport(patientId);
    await expect(
      whileWithdrawing(patientId, () =>
        bookAppointment(patientId, { slotId: slot.id, submissionId }),
      ),
    ).rejects.toMatchObject({ code: "consent_required" });
  });

  it("neither deadlocks with a withdrawal nor loses the answer when it comes first", async () => {
    const patientId = await aPatientWhoConsented();
    const { submissionId } = await startIntake(patientId, {
      description: "I have a cough",
      locale: "en",
    });
    const results = await Promise.allSettled([
      withdrawConsent(patientId),
      answerFollowUp(patientId, submissionId, { text: "two weeks" }),
    ]);
    for (const result of results) {
      if (result.status === "rejected") {
        expect((result.reason as { code?: string }).code).toBe("consent_required");
      }
    }
    expect(results[0].status).toBe("fulfilled");
  });
});
