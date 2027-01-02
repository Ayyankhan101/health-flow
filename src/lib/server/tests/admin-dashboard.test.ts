/** The numbers on the administrator's overview: accounts and appointment times only. */
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db/client";
import {
  appointment,
  availabilitySlot,
  doctorDocument,
  doctorProfile,
  userAccount,
  type AppointmentStatus,
} from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { adminOverview } from "../admin-dashboard";
import { adminAppointments } from "../appointments";
import { addDoctorDocument } from "../doctors";
import { PDF_BASE64, aPatient, aPendingDoctor, anApprovedDoctor } from "./fixtures";

/** A Wednesday at noon in Karachi, far from every account the fixtures create. */
const NOW = new Date("2028-03-15T12:00:00+05:00");
const at = (day: string, clock = "10:00") => new Date(`${day}T${clock}:00+05:00`);

let patientId: string;
let doctorId: string;

async function visit(
  startsAt: Date,
  status: AppointmentStatus = "completed",
  doctor = doctorId,
) {
  const [row] = await db
    .insert(appointment)
    .values({ patientId, doctorId: doctor, startsAt, durationMinutes: 30, status })
    .returning({ id: appointment.id });
  return row!.id;
}

beforeEach(async () => {
  await resetDatabase();
  patientId = await aPatient("Amina Khan");
  doctorId = await anApprovedDoctor({ fullName: "Dr Busy" });
});

afterEach(() => vi.unstubAllEnvs());

describe("the time the overview covers", () => {
  it("is whole days in Karachi that end with yesterday, and as many before them", async () => {
    await visit(at("2028-03-14", "23:59"));
    await visit(at("2028-03-08", "00:00"));
    // One minute earlier, so it belongs to the seven days before.
    await visit(at("2028-03-07", "23:59"), "cancelled");
    await visit(at("2028-03-01", "00:00"));
    await visit(at("2028-02-29", "23:59"));
    // Today is not over, so it is not compared with whole days.
    await visit(at("2028-03-15", "00:00"));

    const { visits, before } = await adminOverview(7, NOW);

    expect(visits.map((row) => row.day)).toEqual([
      "2028-03-08",
      "2028-03-09",
      "2028-03-10",
      "2028-03-11",
      "2028-03-12",
      "2028-03-13",
      "2028-03-14",
    ]);
    expect(visits[0]).toEqual({
      day: "2028-03-08",
      completed: 1,
      confirmed: 0,
      cancelled: 0,
      missed: 0,
    });
    expect(visits[3]!.completed).toBe(0);
    expect(visits[6]!.completed).toBe(1);
    expect(before).toEqual({ completed: 1, confirmed: 0, cancelled: 1, missed: 0 });
  });

  it("counts a day exactly as the list of that day shows it", async () => {
    await visit(at("2028-03-10", "09:00"));
    await visit(at("2028-03-10", "10:00"), "cancelled");
    await visit(at("2028-03-10", "11:00"), "missed");
    await visit(at("2028-03-10", "12:00"), "confirmed");

    const { visits } = await adminOverview(7, NOW);
    const { day, ...counts } = visits.find((row) => row.day === "2028-03-10")!;

    expect(counts).toEqual({ completed: 1, confirmed: 1, cancelled: 1, missed: 1 });
    expect(await adminAppointments({ day }, NOW)).toHaveLength(4);
  });

  it("counts the patients who joined in it, and in the time before", async () => {
    const joined = (id: string, createdAt: Date) =>
      db.update(userAccount).set({ createdAt }).where(eq(userAccount.id, id));
    await joined(patientId, at("2028-03-14", "23:00"));
    await joined(await aPatient(), at("2028-03-08", "00:00"));
    await joined(await aPatient(), at("2028-03-07", "23:59"));
    await joined(await aPatient(), at("2028-03-15", "01:00"));
    await joined(doctorId, at("2028-03-10"));

    expect((await adminOverview(7, NOW)).newPatients).toEqual({ now: 2, before: 1 });
  });
});

describe("today", () => {
  it("says what is done, what is still to come and when the next one is", async () => {
    await visit(at("2028-03-15", "09:00"));
    await visit(at("2028-03-15", "10:00"), "cancelled");
    await visit(at("2028-03-15", "17:30"), "confirmed");
    await visit(at("2028-03-15", "15:20"), "confirmed");
    // The patient is with the doctor: not over, but not the next one either.
    await visit(at("2028-03-15", "11:45"), "confirmed");
    // Its time is over, but the call may run on, so nobody is late to close it yet.
    await visit(at("2028-03-15", "11:15"), "confirmed");
    await visit(at("2028-03-16", "09:00"), "confirmed");

    const { today } = await adminOverview(7, NOW);

    expect(today).toEqual({
      completed: 1,
      cancelled: 1,
      missed: 0,
      confirmed: 4,
      started: 2,
      toCome: 2,
      notClosed: 0,
      next: at("2028-03-15", "15:20"),
    });
    // The same moment decides in the task and in its list.
    expect((await adminOverview(7, NOW)).notClosed.total).toBe(0);
  });

  it("has no next visit when nothing is left", async () => {
    await visit(at("2028-03-15", "09:00"), "confirmed");
    expect((await adminOverview(7, NOW)).today).toMatchObject({
      confirmed: 1,
      started: 0,
      toCome: 0,
      notClosed: 1,
      next: null,
    });
  });
});

describe("what waits for somebody", () => {
  it("tells the doctors whose documents can be checked from those who sent none", async () => {
    await aPendingDoctor();
    const ready = await aPendingDoctor();
    for (const [filename, day] of [
      ["first.pdf", "2028-03-10"],
      ["second.pdf", "2028-03-12"],
    ] as const) {
      await addDoctorDocument(ready, {
        filename,
        contentType: "application/pdf",
        data: PDF_BASE64,
      });
      await db
        .update(doctorDocument)
        .set({ uploadedAt: at(day) })
        .where(eq(doctorDocument.filename, filename));
    }

    expect((await adminOverview(7, NOW)).pending).toEqual({
      total: 2,
      ready: 1,
      since: at("2028-03-10"),
    });
  });

  it("finds the past visits that no doctor closed, and the list shows the same ones", async () => {
    const other = await anApprovedDoctor({ fullName: "Dr Other" });
    const old = await visit(at("2027-11-01"), "confirmed");
    const recent = await visit(at("2028-03-14"), "confirmed");
    const theirs = await visit(at("2028-03-13"), "confirmed", other);
    await visit(at("2028-03-12"));
    await visit(at("2028-03-12", "12:00"), "cancelled");
    // Ended at 11:45, and a call may run on for half an hour after that.
    await visit(at("2028-03-15", "11:15"), "confirmed");
    await visit(at("2028-03-16"), "confirmed");

    expect((await adminOverview(7, NOW)).notClosed).toEqual({
      total: 3,
      doctors: [
        { name: "Dr Busy", total: 2 },
        { name: "Dr Other", total: 1 },
      ],
      left: [],
    });
    const list = await adminAppointments({ status: "not closed" }, NOW);
    expect(list.map((row) => row.id)).toEqual([recent, theirs, old]);
  });

  it("sets apart the visits of doctors who can no longer close them", async () => {
    const suspended = await anApprovedDoctor({ fullName: "Dr Suspended" });
    const away = await anApprovedDoctor({ fullName: "Dr Switched Off" });
    await visit(at("2028-03-14"), "confirmed");
    const theirs = [
      await visit(at("2028-03-13", "10:00"), "confirmed", suspended),
      await visit(at("2028-03-12", "10:00"), "confirmed", suspended),
      await visit(at("2028-03-11", "10:00"), "confirmed", away),
    ];
    await db
      .update(doctorProfile)
      .set({ status: "suspended" })
      .where(eq(doctorProfile.userId, suspended));
    await db.update(userAccount).set({ active: false }).where(eq(userAccount.id, away));

    expect((await adminOverview(7, NOW)).notClosed).toEqual({
      total: 4,
      doctors: [{ name: "Dr Busy", total: 1 }],
      left: [
        { name: "Dr Suspended", total: 2 },
        { name: "Dr Switched Off", total: 1 },
      ],
    });
    // Exactly these are the ones the list lets the administrator cancel.
    const list = await adminAppointments({ status: "not closed" }, NOW);
    expect(list.filter((row) => row.canCancel).map((row) => row.id)).toEqual(theirs);
  });
});

describe("when and where the visits are", () => {
  it("counts them by weekday and hour on the clinic's clock", async () => {
    await visit(at("2028-03-13", "00:30"));
    await visit(at("2028-03-14", "10:00"));
    await visit(at("2028-03-14", "10:40"), "cancelled");

    expect((await adminOverview(7, NOW)).times).toEqual([
      { weekday: 1, hour: 0, total: 1 },
      { weekday: 2, hour: 10, total: 2 },
    ]);
  });

  it("counts them by type of doctor, the busiest first", async () => {
    const heart = await anApprovedDoctor({ specialty: "Cardiology" });
    await visit(at("2028-03-10", "10:00"));
    await visit(at("2028-03-10", "11:00"), "completed", heart);
    await visit(at("2028-03-10", "12:00"), "cancelled", heart);

    // The name as it is stored, because the list of doctors is searched with it.
    expect((await adminOverview(7, NOW)).fields).toEqual([
      { field: "Cardiology", total: 2 },
      { field: "General Physician", total: 1 },
    ]);
  });

  it("shows the next seven days: what is booked, what is open and who has no time", async () => {
    await anApprovedDoctor({ fullName: "Dr Away" });
    const slot = (startsAt: Date) =>
      db.insert(availabilitySlot).values({ doctorId, startsAt, durationMinutes: 30 });
    await slot(at("2028-03-15", "18:00"));
    await slot(at("2028-03-16", "09:00"));
    await slot(at("2028-03-16", "10:00"));
    await slot(at("2028-03-22", "23:00"));
    await slot(at("2028-03-23", "00:00"));
    await visit(at("2028-03-16", "10:00"), "confirmed");
    await visit(at("2028-03-16", "12:00"), "cancelled");

    const { week } = await adminOverview(7, NOW);

    expect(week.days.map((row) => row.day)).toEqual([
      "2028-03-16",
      "2028-03-17",
      "2028-03-18",
      "2028-03-19",
      "2028-03-20",
      "2028-03-21",
      "2028-03-22",
    ]);
    expect(week.days[0]!.booked).toBe(1);
    expect(
      await adminAppointments({ status: "confirmed", day: "2028-03-16" }, NOW),
    ).toHaveLength(1);
    expect(week.openTimes).toBe(2);
    expect(week.doctors).toBe(2);
    expect(week.withoutTime).toEqual(["Dr Away"]);
    expect(week.unpaid).toBe(0);
  });

  it("says which booked visits were not paid in time, because their time is open too", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "fake");
    const due = async (day: string, paid: Partial<typeof appointment.$inferInsert>) => {
      await db.insert(availabilitySlot).values({
        doctorId,
        startsAt: at(day),
        durationMinutes: 30,
      });
      const id = await visit(at(day), "confirmed");
      await db
        .update(appointment)
        .set({ paymentDue: true, createdAt: at("2028-03-14"), ...paid })
        .where(eq(appointment.id, id));
    };
    await due("2028-03-16", {});
    await due("2028-03-17", { paidAt: at("2028-03-14", "10:05") });
    // Booked a moment ago, so the patient still has time to pay.
    await due("2028-03-18", { createdAt: NOW });

    const { week } = await adminOverview(7, NOW);

    expect(week.days.reduce((sum, row) => sum + row.booked, 0)).toBe(3);
    expect(week.unpaid).toBe(1);
    expect(week.openTimes).toBe(1);
  });
});

it("names no patient", async () => {
  await visit(at("2028-03-10"), "confirmed");
  await visit(at("2028-03-16"), "confirmed");
  const shown = JSON.stringify(await adminOverview(28, NOW));
  expect(shown).toContain("Dr Busy");
  expect(shown).not.toContain("Amina Khan");
  expect(shown).not.toContain(patientId);
});

it("answers with zeros when nothing has happened yet", async () => {
  await resetDatabase();
  const overview = await adminOverview(84, NOW);
  expect(overview.visits).toHaveLength(84);
  expect(overview).toMatchObject({
    newPatients: { now: 0, before: 0 },
    pending: { total: 0, ready: 0, since: null },
    notClosed: { total: 0, doctors: [], left: [] },
    times: [],
    fields: [],
  });
  expect(overview.week).toMatchObject({ openTimes: 0, doctors: 0, withoutTime: [] });
});
