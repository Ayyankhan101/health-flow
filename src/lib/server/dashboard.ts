import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, userAccount } from "@/db/schema";
import { sameClinicDay } from "@/lib/time";
import { awaitsPayment } from "@/packages/payments";
import { doctorAppointments } from "./appointments";
import { assertApprovedDoctor, ownSlots } from "./doctors";

/** The doctor's working day: what is on, what is next and what was left undone. */
export async function doctorDashboard(doctorId: string, now: Date = new Date()) {
  // All of them: a list that stops at its limit drops the oldest, which are the unclosed ones.
  const open = await doctorAppointments(
    doctorId,
    { status: "confirmed" },
    now,
    Number.MAX_SAFE_INTEGER,
  );
  const over = (row: { startsAt: Date; durationMinutes: number }) =>
    row.startsAt.getTime() + row.durationMinutes * 60_000 <= now.getTime();
  const coming = open.filter((row) => !over(row));
  return {
    today: coming.filter((row) => sameClinicDay(row.startsAt, now)),
    next: coming[0] ?? null,
    toReview: coming.filter((row) => row.hasReport && !row.reviewed),
    /** The time has passed, but nobody wrote a note or marked the visit missed. */
    toClose: open.filter(over),
    coming: coming.length,
    /** Everything the list of confirmed visits shows: the coming ones and the unclosed. */
    confirmed: open.length,
    freeTimes: (await ownSlots(doctorId, now)).filter((slot) => !slot.booked).length,
  };
}

/**
 * The people whose history this doctor may open, by name: the same rule as
 * `canReadHistory`. Names and times only, so nothing clinical is read here.
 */
export async function doctorPatients(doctorId: string, now: Date = new Date()) {
  await assertApprovedDoctor(db, doctorId);
  const rows = await db
    .select({
      id: appointment.patientId,
      name: userAccount.fullName,
      startsAt: appointment.startsAt,
      status: appointment.status,
      paymentDue: appointment.paymentDue,
      paidAt: appointment.paidAt,
    })
    .from(appointment)
    .innerJoin(userAccount, eq(userAccount.id, appointment.patientId))
    .where(
      and(
        eq(appointment.doctorId, doctorId),
        inArray(appointment.status, ["confirmed", "completed"]),
      ),
    )
    .orderBy(asc(appointment.startsAt));

  const patients = new Map<
    string,
    {
      id: string;
      name: string;
      completed: number;
      lastVisit: Date | null;
      nextVisit: Date | null;
    }
  >();
  for (const row of rows) {
    if (awaitsPayment(row)) continue;
    const entry = patients.get(row.id) ?? {
      id: row.id,
      name: row.name,
      completed: 0,
      lastVisit: null,
      nextVisit: null,
    };
    if (row.status === "completed") {
      entry.completed += 1;
      entry.lastVisit = row.startsAt;
    } else if (row.startsAt > now) {
      entry.nextVisit ??= row.startsAt;
    }
    patients.set(row.id, entry);
  }
  // Names are encrypted in the database, so they are sorted here.
  return [...patients.values()].sort((a, b) => a.name.localeCompare(b.name));
}
