import type { InterviewViewData } from "./interview-types";

export type InterviewPhase = "consent" | "interview" | "escalation" | "completed" | "closed";

/**
 * The phase an interview page opens in, on first load or a reload.
 *
 * A stopped (abandoned) session has no next question and is already closed —
 * it must show the same closed screen the patient saw when they pressed stop,
 * never fall through to an interview with nothing to ask.
 */
export function initialInterviewPhase(
  view: Pick<InterviewViewData, "status" | "completed" | "needsConsent" | "escalation">,
): InterviewPhase {
  if (view.escalation) return "escalation";
  if (view.status === "abandoned") return "closed";
  if (view.completed) return "completed";
  if (view.needsConsent) return "consent";
  return "interview";
}
