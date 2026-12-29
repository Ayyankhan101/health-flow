/** What happens to drafts that are open when a doctor's question is replaced. */
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import { symptomSubmission } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import type { LlmProvider } from "@/packages/llm";
import { grantConsent } from "../consent";
import { answerFollowUp, startIntake } from "../intake";
import { aPatient } from "./fixtures";

vi.mock(
  "@/packages/clinical-protocol/lib/specialty-questions",
  async (importOriginal) => {
    const list = await importOriginal<{
      SPECIALTY_QUESTIONS: { questions: { key: string }[] }[];
    }>();
    return {
      ...list,
      SPECIALTY_QUESTIONS: list.SPECIALTY_QUESTIONS.map((set) => ({
        ...set,
        questions: set.questions.map((question) =>
          question.key === "gp_fever" ? { ...question, retired: true } : question,
        ),
      })),
    };
  },
);

/** Everything the common questions ask, so the doctor's questions come first. */
const COMPLETE =
  "I have a cough for 2 days, it is 3/10. I am taking nothing new. No allergies. I have not seen a doctor.";

async function aDraft(provider?: LlmProvider) {
  const patientId = await aPatient();
  await grantConsent(patientId, { locale: "en" });
  const draft = await startIntake(
    patientId,
    { description: COMPLETE, locale: "en", specialty: "General Physician" },
    provider,
  );
  return { patientId, draft };
}

beforeEach(async () => {
  await resetDatabase();
});

describe("a question that was retired", () => {
  it("is not asked, offered to the model or listed as missing in a new draft", async () => {
    const offered: string[] = [];
    const { draft } = await aDraft({
      id: "spy",
      extract: async (request) => {
        offered.push(...request.allowedSlots.map((entry) => entry.key));
        return { intent: "answer", updates: [] };
      },
    });
    expect(offered).toContain("gp_eating_sleep_weight");
    expect(offered).not.toContain("gp_fever");
    expect(draft.summary.items.map((item) => item.slot)).not.toContain("gp_fever");
  });

  it("can still be answered by a patient who has it on their screen", async () => {
    const { patientId, draft } = await aDraft();
    expect(draft.question?.slot).toBe("gp_eating_sleep_weight");
    await db
      .update(symptomSubmission)
      .set({ currentQuestionId: "intake.gp_fever" })
      .where(eq(symptomSubmission.id, draft.submissionId));

    const next = await answerFollowUp(patientId, draft.submissionId, {
      text: "Yes, 101",
      question: "intake.gp_fever",
    });
    expect(next.question?.slot).toBe("gp_eating_sleep_weight");
    expect(next.summary.items.find((item) => item.slot === "gp_fever")).toMatchObject({
      status: "provided",
      quote: "Yes, 101",
    });
  });
});
