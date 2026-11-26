/**
 * Where an appointment stands on the patient's path: booked, interview,
 * payment, meeting. A pure function of the fields the dashboard already has
 * (`UpcomingAppointment`), so the tracker never claims more than the data says.
 *
 * - `done`: finished. The meeting is never done: the app cannot know the visit
 *   happened, only that the doctor opened the room.
 * - `current`: the one step the patient can act on or is waiting for.
 * - `todo`: still ahead.
 * - `unavailable`: will not happen for this appointment. A `closed` draft (an
 *   escalated or abandoned interview) has no report, so there is no checkout
 *   and no meeting to point at.
 */
export type StepKey = "booked" | "interview" | "payment" | "meeting";
export type StepState = "done" | "current" | "todo" | "unavailable";

export interface Step {
  key: StepKey;
  state: StepState;
}

export interface StepInput {
  draftStatus: "pending" | "started" | "ready" | "closed";
  paymentStatus: "none" | "pending" | "failed" | "succeeded";
  meeting: "none" | "waiting" | "open";
}

export function appointmentSteps(input: StepInput): Step[] {
  const { draftStatus, paymentStatus } = input;

  if (draftStatus === "closed") {
    return [
      { key: "booked", state: "done" },
      { key: "interview", state: "done" },
      { key: "payment", state: "unavailable" },
      { key: "meeting", state: "unavailable" },
    ];
  }

  if (draftStatus !== "ready") {
    return [
      { key: "booked", state: "done" },
      { key: "interview", state: "current" },
      { key: "payment", state: "todo" },
      { key: "meeting", state: "todo" },
    ];
  }

  const paid = paymentStatus === "succeeded";
  return [
    { key: "booked", state: "done" },
    { key: "interview", state: "done" },
    { key: "payment", state: paid ? "done" : "current" },
    // The server only reports a waiting or open meeting for a paid appointment,
    // so payment alone decides whether the meeting is the step in front.
    { key: "meeting", state: paid ? "current" : "todo" },
  ];
}
