import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { auditEvent } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { grantConsent } from "../consent";
import { answerFollowUp, currentDraft, startIntake } from "../intake";
import { patientReport } from "../reports";
import { aPatient } from "./fixtures";

const DESCRIPTION = "I have a headache for 3 days. I am taking Panadol.";

async function aConsentingPatient() {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  return patientId;
}

beforeEach(async () => {
  await resetDatabase();
});

describe("the summary beside the questions", () => {
  it("is there from the first words, and grows with each answer", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
    });
    const line = (from: typeof draft, slot: string) =>
      from.summary.items.find((item) => item.slot === slot);
    expect(line(draft, "duration")).toMatchObject({ status: "provided" });
    expect(line(draft, "severity")).toMatchObject({ status: "not_provided" });
    expect(draft.summary.originalWords).toEqual([DESCRIPTION]);

    const next = await answerFollowUp(patientId, draft.submissionId, { text: "6" });
    expect(line(next, "severity")).toMatchObject({ value: "6 / 10" });
    expect(next.summary.originalWords).toEqual([DESCRIPTION, "6"]);
  });

  it("is the very report the patient checks and sends", async () => {
    const patientId = await aConsentingPatient();
    const draft = await startIntake(patientId, {
      description: `${DESCRIPTION} It is 5/10. No known allergies. I have not seen a doctor.`,
      locale: "en",
    });
    expect(draft.status).toBe("ready");
    const report = await patientReport(patientId, draft.submissionId);
    expect(draft.summary).toEqual(report.content);
  });

  it("is recorded as read when the patient comes back to it", async () => {
    const patientId = await aConsentingPatient();
    const reads = () =>
      db
        .select({ subjectId: auditEvent.subjectId })
        .from(auditEvent)
        .where(
          and(eq(auditEvent.action, "intake.viewed"), eq(auditEvent.actorId, patientId)),
        );

    expect(await currentDraft(patientId)).toBeNull();
    expect(await reads()).toEqual([]);

    const { submissionId } = await startIntake(patientId, {
      description: DESCRIPTION,
      locale: "en",
    });
    await currentDraft(patientId);
    expect(await reads()).toEqual([{ subjectId: submissionId }]);
  });
});
