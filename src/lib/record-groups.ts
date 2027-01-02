import type {
  PatientRecord,
  RecordAppointment,
  RecordIntake,
} from "@/lib/server/records";

/** An appointment that stands, with the answers its doctor gets. */
export interface BookedVisit {
  visit: RecordAppointment;
  answers: RecordIntake | null;
}

export type OtherEntry =
  | { kind: "visit"; at: Date; visit: RecordAppointment }
  | { kind: "answers"; at: Date; answers: RecordIntake };

export interface RecordGroups {
  /** Soonest first. */
  booked: BookedVisit[];
  /** Newest first. */
  unsent: RecordIntake[];
  /** Newest first. */
  past: RecordAppointment[];
  /** Newest first. */
  others: OtherEntry[];
}

const intakeAt = (intake: RecordIntake) => intake.submittedAt ?? intake.startedAt;

const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * Equal dates go by id, so a page shows the same order whatever order the server
 * returned. Plain comparison, not `localeCompare`, because browsers differ.
 */
const soonestFirst = <T>(items: T[], at: (item: T) => Date, id: (item: T) => string) =>
  [...items].sort((a, b) => at(a).getTime() - at(b).getTime() || byId(id(a), id(b)));

const newestFirst = <T>(items: T[], at: (item: T) => Date, id: (item: T) => string) =>
  soonestFirst(items, at, id).reverse();

/**
 * Sorts the patient's record into the groups its pages show. An intake that an
 * appointment on the page shows leaves the lists; nothing else does, so no entry
 * is lost.
 */
export function sortRecord({
  appointments,
  intakes,
}: Pick<PatientRecord, "appointments" | "intakes">): RecordGroups {
  const confirmed = appointments.filter((visit) => visit.status === "confirmed");
  const completed = appointments.filter((visit) => visit.status === "completed");
  const answersOf = new Map(intakes.map((entry) => [entry.submissionId, entry]));

  // A booked visit always shows its answers, a past one only with its report.
  const folded = new Set(
    [...confirmed, ...completed.filter((visit) => visit.report !== null)].flatMap(
      (visit) => (visit.submissionId ? [visit.submissionId] : []),
    ),
  );
  const unfolded = intakes.filter((entry) => !folded.has(entry.submissionId));
  const isUnsent = (entry: RecordIntake) =>
    entry.status === "in_progress" ||
    entry.status === "ready" ||
    (entry.status === "submitted" && !entry.sent);

  const others: OtherEntry[] = [
    ...appointments
      .filter((visit) => visit.status !== "confirmed" && visit.status !== "completed")
      .map((visit): OtherEntry => ({ kind: "visit", at: visit.startsAt, visit })),
    ...unfolded
      .filter((entry) => !isUnsent(entry))
      .map((answers): OtherEntry => ({
        kind: "answers",
        at: intakeAt(answers),
        answers,
      })),
  ];

  return {
    booked: soonestFirst(
      confirmed.map((visit) => ({
        visit,
        answers: visit.submissionId ? (answersOf.get(visit.submissionId) ?? null) : null,
      })),
      (entry) => entry.visit.startsAt,
      (entry) => entry.visit.appointmentId,
    ),
    unsent: newestFirst(
      unfolded.filter(isUnsent),
      intakeAt,
      (entry) => entry.submissionId,
    ),
    past: newestFirst(
      completed,
      (visit) => visit.startsAt,
      (visit) => visit.appointmentId,
    ),
    others: newestFirst(
      others,
      (entry) => entry.at,
      (entry) =>
        entry.kind === "visit" ? entry.visit.appointmentId : entry.answers.submissionId,
    ),
  };
}
