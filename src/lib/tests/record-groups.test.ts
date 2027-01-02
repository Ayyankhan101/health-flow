import { describe, expect, it } from "vitest";
import type { RecordAppointment, RecordIntake } from "@/lib/server/records";
import type { ReportContent } from "@/lib/server/reports";
import { sortRecord, type RecordGroups } from "../record-groups";

const at = (day: number) => new Date(Date.UTC(2027, 0, day, 9));

const REPORT: ReportContent = {
  templateId: "intake",
  locale: "en",
  items: [],
  originalWords: ["A cough for two days"],
  redFlag: null,
  bankVersion: "test",
};

/** A confirmed appointment on the given day in January 2027, without answers. */
function visit(
  appointmentId: string,
  day: number,
  over: Partial<RecordAppointment> = {},
): RecordAppointment {
  return {
    appointmentId,
    startsAt: at(day),
    doctorName: "Dr Test",
    specialty: "General Physician",
    registrationNumber: "PMC-1",
    patientName: "Amina Khan",
    report: null,
    note: null,
    prescription: null,
    status: "confirmed",
    hasReport: false,
    reviewed: false,
    submissionId: null,
    ...over,
  };
}

/** A sent intake: it was submitted on the given day. */
function intake(
  submissionId: string,
  day: number,
  over: Partial<RecordIntake> = {},
): RecordIntake {
  return {
    submissionId,
    status: "submitted",
    startedAt: at(day),
    submittedAt: at(day),
    report: REPORT,
    words: null,
    sent: true,
    live: false,
    awaitsPayment: false,
    reviewed: false,
    ...over,
  };
}

/** A visit that holds the answers `submissionId`. */
const holding = (submissionId: string): Partial<RecordAppointment> => ({
  submissionId,
  hasReport: true,
});

const bookedIds = (groups: RecordGroups) =>
  groups.booked.map((entry) => entry.visit.appointmentId);
const pastIds = (groups: RecordGroups) => groups.past.map((entry) => entry.appointmentId);
const unsentIds = (groups: RecordGroups) =>
  groups.unsent.map((entry) => entry.submissionId);
const otherIds = (groups: RecordGroups) =>
  groups.others.map((entry) =>
    entry.kind === "visit" ? entry.visit.appointmentId : entry.answers.submissionId,
  );

/** Every id that a page made of these groups would show, each once. */
function shown(groups: RecordGroups) {
  const visits = new Set([
    ...bookedIds(groups),
    ...pastIds(groups),
    ...groups.others.flatMap((entry) =>
      entry.kind === "visit" ? [entry.visit.appointmentId] : [],
    ),
  ]);
  const answers = new Set([
    ...groups.booked.flatMap((entry) =>
      entry.answers ? [entry.answers.submissionId] : [],
    ),
    ...unsentIds(groups),
    ...groups.others.flatMap((entry) =>
      entry.kind === "answers" ? [entry.answers.submissionId] : [],
    ),
    // A past visit with a report shows the answers inside itself.
    ...groups.past.flatMap((entry) =>
      entry.report && entry.submissionId ? [entry.submissionId] : [],
    ),
  ]);
  return { visits: [...visits].sort(), answers: [...answers].sort() };
}

describe("sorting the patient's record into groups", () => {
  it("shows every appointment and every intake of a mixed record at least once", () => {
    const appointments = [
      visit("a-booked", 20, holding("s-booked")),
      visit("a-booked-bare", 21),
      visit("a-past", 3, { ...holding("s-past"), status: "completed", report: REPORT }),
      visit("a-past-unchecked", 2, { ...holding("s-unchecked"), status: "completed" }),
      visit("a-cancelled", 6, { ...holding("s-cancelled"), status: "cancelled" }),
      visit("a-missed", 7, { status: "missed" }),
    ];
    const intakes = [
      intake("s-booked", 19, { live: true }),
      intake("s-past", 3, { live: true }),
      intake("s-unchecked", 2, { live: true }),
      intake("s-cancelled", 5),
      intake("s-draft", 8, { status: "in_progress", submittedAt: null, sent: false }),
      intake("s-ready", 9, { status: "ready", submittedAt: null, sent: false }),
      intake("s-unsent", 10, { sent: false }),
      intake("s-replaced", 11, { status: "discarded", sent: false }),
      intake("s-elsewhere", 12, { live: true }),
      intake("s-sent-replaced", 13, { status: "discarded" }),
    ];

    expect(shown(sortRecord({ appointments, intakes }))).toEqual({
      visits: appointments.map((entry) => entry.appointmentId).sort(),
      answers: intakes.map((entry) => entry.submissionId).sort(),
    });
  });

  it("puts the booked soonest first, the others newest first, and leaves the input as it was", () => {
    const appointments = [
      visit("booked-late", 20),
      visit("past-old", 1, { status: "completed" }),
      visit("booked-soon", 5),
      visit("cancelled", 2, { status: "cancelled" }),
      visit("past-new", 9, { status: "completed" }),
      visit("missed", 8, { status: "missed" }),
      visit("booked-mid", 12),
    ];
    const intakes = [
      intake("draft", 4, { status: "in_progress", submittedAt: null, sent: false }),
      intake("replaced", 5, { status: "discarded" }),
      intake("unsent", 6, { sent: false }),
      intake("ready", 10, { status: "ready", submittedAt: null, sent: false }),
      intake("old-sent", 3),
    ];
    const before = {
      appointments: appointments.map((entry) => entry.appointmentId),
      intakes: intakes.map((entry) => entry.submissionId),
    };
    Object.freeze(appointments);
    Object.freeze(intakes);

    const groups = sortRecord({ appointments, intakes });

    expect(bookedIds(groups)).toEqual(["booked-soon", "booked-mid", "booked-late"]);
    expect(pastIds(groups)).toEqual(["past-new", "past-old"]);
    expect(unsentIds(groups)).toEqual(["ready", "unsent", "draft"]);
    expect(otherIds(groups)).toEqual(["missed", "replaced", "old-sent", "cancelled"]);
    expect(appointments.map((entry) => entry.appointmentId)).toEqual(before.appointments);
    expect(intakes.map((entry) => entry.submissionId)).toEqual(before.intakes);
  });

  it("dates an intake by when it was sent, and by when it was started if it was not", () => {
    const groups = sortRecord({
      appointments: [],
      intakes: [
        intake("started-later", 5, { status: "ready", submittedAt: null, sent: false }),
        intake("sent-later", 2, { submittedAt: at(10), sent: false }),
      ],
    });
    expect(unsentIds(groups)).toEqual(["sent-later", "started-later"]);
  });

  it("folds the answers into the booked appointment that holds them, paid or not", () => {
    const appointments = [
      visit("a-paid", 5, holding("s-paid")),
      visit("a-unpaid", 6, holding("s-unpaid")),
    ];
    const intakes = [
      intake("s-paid", 4, { live: true }),
      intake("s-unpaid", 4, { live: true, awaitsPayment: true }),
    ];
    const groups = sortRecord({ appointments, intakes });

    expect(groups.booked.map((entry) => entry.answers?.submissionId)).toEqual([
      "s-paid",
      "s-unpaid",
    ]);
    expect(groups.unsent).toEqual([]);
    expect(groups.others).toEqual([]);
  });

  it("does not list answers again that a completed visit shows in its report", () => {
    const groups = sortRecord({
      appointments: [
        visit("a-done", 5, { ...holding("s-done"), status: "completed", report: REPORT }),
      ],
      intakes: [intake("s-done", 4, { live: true })],
    });

    expect(pastIds(groups)).toEqual(["a-done"]);
    expect(groups.unsent).toEqual([]);
    expect(groups.others).toEqual([]);
  });

  it("keeps answers in the closed list when the completed visit has no report to show", () => {
    const groups = sortRecord({
      appointments: [visit("a-done", 5, { ...holding("s-done"), status: "completed" })],
      intakes: [intake("s-done", 4, { live: true })],
    });

    expect(pastIds(groups)).toEqual(["a-done"]);
    expect(otherIds(groups)).toEqual(["s-done"]);
  });

  it("keeps answers a live appointment holds in the closed list when that appointment is not on the page", () => {
    // The profile leaves coming visits out.
    const groups = sortRecord({
      appointments: [],
      intakes: [intake("s-away", 4, { live: true })],
    });

    expect(groups.booked).toEqual([]);
    expect(groups.unsent).toEqual([]);
    expect(otherIds(groups)).toEqual(["s-away"]);
  });

  it("shows answers held by two booked appointments in both", () => {
    const groups = sortRecord({
      appointments: [
        visit("a-first", 5, holding("s-both")),
        visit("a-second", 9, holding("s-both")),
      ],
      intakes: [intake("s-both", 4, { live: true })],
    });

    expect(bookedIds(groups)).toEqual(["a-first", "a-second"]);
    expect(groups.booked.map((entry) => entry.answers?.submissionId)).toEqual([
      "s-both",
      "s-both",
    ]);
    expect(groups.unsent).toEqual([]);
    expect(groups.others).toEqual([]);
  });

  it("keeps answers of a cancelled or missed appointment in the closed list, beside it", () => {
    const groups = sortRecord({
      appointments: [
        visit("a-cancelled", 6, { ...holding("s-cancelled"), status: "cancelled" }),
        visit("a-missed", 8, { ...holding("s-missed"), status: "missed" }),
      ],
      intakes: [intake("s-cancelled", 5), intake("s-missed", 7)],
    });

    expect(groups.booked).toEqual([]);
    expect(groups.unsent).toEqual([]);
    expect([...otherIds(groups)].sort()).toEqual([
      "a-cancelled",
      "a-missed",
      "s-cancelled",
      "s-missed",
    ]);
  });

  it("sends answers not yet sent to the unsent list, and replaced ones to the closed list, sent or not", () => {
    const groups = sortRecord({
      appointments: [],
      intakes: [
        intake("s-never-sent", 4, { sent: false }),
        intake("s-replaced", 5, { status: "discarded", sent: false }),
        intake("s-sent-replaced", 6, { status: "discarded", sent: true }),
        intake("s-sent-once", 7, { sent: true }),
      ],
    });

    expect(unsentIds(groups)).toEqual(["s-never-sent"]);
    expect(otherIds(groups)).toEqual(["s-sent-once", "s-sent-replaced", "s-replaced"]);
  });

  it("keeps a fixed order for equal dates, whatever the order of the input", () => {
    const appointments = [
      visit("b1", 15),
      visit("b2", 15),
      visit("p1", 3, { status: "completed" }),
      visit("p2", 3, { status: "completed" }),
      visit("c1", 4, { status: "cancelled" }),
      visit("c2", 4, { status: "cancelled" }),
    ];
    const intakes = [
      intake("u1", 6, { sent: false }),
      intake("u2", 6, { sent: false }),
      intake("d1", 4, { status: "discarded", sent: false }),
      intake("d2", 4, { status: "discarded", sent: false }),
    ];

    const forward = sortRecord({ appointments, intakes });
    const backward = sortRecord({
      appointments: [...appointments].reverse(),
      intakes: [...intakes].reverse(),
    });

    expect(backward).toEqual(forward);
    // Ties go by id, in the direction of the list.
    expect(bookedIds(forward)).toEqual(["b1", "b2"]);
    expect(pastIds(forward)).toEqual(["p2", "p1"]);
    expect(unsentIds(forward)).toEqual(["u2", "u1"]);
    expect(otherIds(forward)).toEqual(["d2", "d1", "c2", "c1"]);
  });
});
