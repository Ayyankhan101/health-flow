import { describe, expect, it } from "vitest";
import { appointmentSteps, type StepInput } from "../appointment-steps";

const base: StepInput = {
  draftStatus: "pending",
  paymentStatus: "none",
  meeting: "none",
};

function states(input: Partial<StepInput>) {
  return appointmentSteps({ ...base, ...input }).map(
    (step) => `${step.key}:${step.state}`,
  );
}

describe("appointmentSteps", () => {
  it("always lists the four steps in order, booking first", () => {
    expect(appointmentSteps(base).map((step) => step.key)).toEqual([
      "booked",
      "interview",
      "payment",
      "meeting",
    ]);
  });

  it("starts at the interview when nothing is answered yet", () => {
    expect(states({ draftStatus: "pending" })).toEqual([
      "booked:done",
      "interview:current",
      "payment:todo",
      "meeting:todo",
    ]);
  });

  it("keeps the interview current while it is running", () => {
    expect(states({ draftStatus: "started" })).toEqual([
      "booked:done",
      "interview:current",
      "payment:todo",
      "meeting:todo",
    ]);
  });

  it("points at payment once the report is ready and unpaid", () => {
    expect(states({ draftStatus: "ready", paymentStatus: "none" })).toEqual([
      "booked:done",
      "interview:done",
      "payment:current",
      "meeting:todo",
    ]);
  });

  it("keeps payment current while a checkout is pending or after it failed", () => {
    for (const paymentStatus of ["pending", "failed"] as const) {
      expect(states({ draftStatus: "ready", paymentStatus })).toEqual([
        "booked:done",
        "interview:done",
        "payment:current",
        "meeting:todo",
      ]);
    }
  });

  it("moves to the meeting once paid, whether it is waiting or open", () => {
    for (const meeting of ["waiting", "open"] as const) {
      expect(
        states({ draftStatus: "ready", paymentStatus: "succeeded", meeting }),
      ).toEqual(["booked:done", "interview:done", "payment:done", "meeting:current"]);
    }
  });

  it("never marks the meeting done: the app cannot know the visit happened", () => {
    const all = [
      { draftStatus: "pending" },
      { draftStatus: "started" },
      { draftStatus: "ready" },
      { draftStatus: "closed" },
    ] as const;
    for (const draft of all) {
      for (const meeting of ["none", "waiting", "open"] as const) {
        const meetingStep = appointmentSteps({
          ...base,
          ...draft,
          paymentStatus: "succeeded",
          meeting,
        }).find((step) => step.key === "meeting");
        expect(meetingStep?.state).not.toBe("done");
      }
    }
  });

  it("never points a closed interview toward payment or the meeting", () => {
    // closed covers escalated interviews (a red flag told the patient to get
    // urgent care) and abandoned ones: there is no report, so no checkout.
    expect(states({ draftStatus: "closed" })).toEqual([
      "booked:done",
      "interview:done",
      "payment:unavailable",
      "meeting:unavailable",
    ]);
  });

  it("has at most one current step", () => {
    const drafts = ["pending", "started", "ready", "closed"] as const;
    const payments = ["none", "pending", "failed", "succeeded"] as const;
    const meetings = ["none", "waiting", "open"] as const;
    for (const draftStatus of drafts) {
      for (const paymentStatus of payments) {
        for (const meeting of meetings) {
          const current = appointmentSteps({
            draftStatus,
            paymentStatus,
            meeting,
          }).filter((step) => step.state === "current");
          expect(current.length).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});
