import { describe, expect, it } from "vitest";
import { initialInterviewPhase } from "../interview-phase";
import type { InterviewViewData } from "../interview-types";

type View = Parameters<typeof initialInterviewPhase>[0];

function view(overrides: Partial<View> = {}): View {
  return {
    status: "in_progress",
    completed: false,
    needsConsent: false,
    escalation: null,
    ...overrides,
  } as View;
}

describe("initialInterviewPhase", () => {
  it("shows the closed screen when reopening a stopped (abandoned) interview", () => {
    expect(initialInterviewPhase(view({ status: "abandoned" }))).toBe("closed");
  });

  it("shows the thank-you screen for a completed interview", () => {
    expect(initialInterviewPhase(view({ status: "completed", completed: true }))).toBe(
      "completed",
    );
  });

  it("shows the escalation screen when a red flag fired, even alongside completed", () => {
    const escalation = {
      severity: "emergency" as const,
      title: "This may need emergency care",
      body: "Call emergency services now.",
    };
    expect(
      initialInterviewPhase(view({ status: "escalated", completed: true, escalation })),
    ).toBe("escalation");
  });

  it("asks for consent first when no consent record exists", () => {
    expect(initialInterviewPhase(view({ status: "invited", needsConsent: true }))).toBe(
      "consent",
    );
  });

  it("resumes the interview for an active session", () => {
    expect(initialInterviewPhase(view({ status: "in_progress" }))).toBe("interview");
  });
});
