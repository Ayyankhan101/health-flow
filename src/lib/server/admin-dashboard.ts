import { and, asc, count, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  availabilitySlot,
  doctorDocument,
  doctorProfile,
  userAccount,
} from "@/db/schema";
import { addUp, noVisits, type Counts, type Range } from "@/lib/admin-overview";
import { addClinicDays, clinicDayKey } from "@/lib/time";
import { callClosesAt, clinicDayStart, notClosed } from "./appointments";
import { openTime, paymentLapsed } from "./doctors";

// Written out, not sent as a value: a query may only group by the very text it selects.
const clinicTime = sql`(${appointment.startsAt} at time zone 'Asia/Karachi')`;
const clinicDate = sql<string>`to_char(${clinicTime}, 'YYYY-MM-DD')`;
const weekday = sql<number>`extract(isodow from ${clinicTime})::int`;
const hour = sql<number>`extract(hour from ${clinicTime})::int`;
/** Anyone else may sign in, but can close no visit and is offered to no patient. */
const working = and(eq(doctorProfile.status, "approved"), eq(userAccount.active, true))!;

/**
 * What the administrator's overview shows. Accounts and appointment times only: nothing
 * from a report, a note or a file is read here, and no patient is named.
 *
 * It looks at whole days that end with yesterday, and at as many days before them, so
 * that a half day is never compared with a full one. Today stands on its own.
 */
export async function adminOverview(days: Range, now: Date = new Date()) {
  const today = clinicDayKey(now);
  const dayAfter = (count: number) => addClinicDays(today, count);
  const from = dayAfter(-days);
  const before = dayAfter(-2 * days);
  const between = (first: string, end: string) =>
    and(
      gte(appointment.startsAt, clinicDayStart(first)),
      lt(appointment.startsAt, clinicDayStart(end)),
    );

  const [byDay, left, joined, times, fields, waiting, unclosed, doctors] =
    await Promise.all([
      db
        .select({
          day: clinicDate,
          status: appointment.status,
          total: count(),
          unpaid: sql<number>`count(*) filter (where ${paymentLapsed(now)})::int`,
        })
        .from(appointment)
        .where(between(before, dayAfter(8)))
        .groupBy(clinicDate, appointment.status),
      db
        .select({
          startsAt: appointment.startsAt,
          durationMinutes: appointment.durationMinutes,
        })
        .from(appointment)
        .where(and(eq(appointment.status, "confirmed"), between(today, dayAfter(1))))
        .orderBy(asc(appointment.startsAt)),
      db
        .select({
          now: sql<number>`count(*) filter (where ${userAccount.createdAt} >= ${clinicDayStart(from).toISOString()})::int`,
          total: count(),
        })
        .from(userAccount)
        .where(
          and(
            eq(userAccount.role, "patient"),
            gte(userAccount.createdAt, clinicDayStart(before)),
            lt(userAccount.createdAt, clinicDayStart(today)),
          ),
        ),
      db
        .select({ weekday, hour, total: count() })
        .from(appointment)
        .where(between(from, today))
        .groupBy(weekday, hour)
        .orderBy(weekday, hour),
      db
        .select({ field: doctorProfile.specialty, total: count() })
        .from(appointment)
        .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
        .where(between(from, today))
        .groupBy(doctorProfile.specialty)
        .orderBy(desc(count()), asc(doctorProfile.specialty)),
      db
        .select({
          total: sql<number>`count(distinct ${doctorProfile.userId})::int`,
          ready: sql<number>`count(distinct ${doctorDocument.doctorId})::int`,
          since: sql<string | null>`min(${doctorDocument.uploadedAt})`,
        })
        .from(doctorProfile)
        .leftJoin(doctorDocument, eq(doctorDocument.doctorId, doctorProfile.userId))
        .where(eq(doctorProfile.status, "pending")),
      db
        .select({
          name: userAccount.fullName,
          total: count(),
          working: sql<boolean>`bool_and(${working})`,
        })
        .from(appointment)
        .innerJoin(userAccount, eq(userAccount.id, appointment.doctorId))
        .innerJoin(doctorProfile, eq(doctorProfile.userId, appointment.doctorId))
        .where(notClosed(now))
        .groupBy(userAccount.id, userAccount.fullName)
        .orderBy(desc(count()), asc(userAccount.fullName)),
      db
        .select({ name: userAccount.fullName, open: count(availabilitySlot.id) })
        .from(userAccount)
        .innerJoin(doctorProfile, eq(doctorProfile.userId, userAccount.id))
        .leftJoin(
          availabilitySlot,
          and(
            eq(availabilitySlot.doctorId, userAccount.id),
            gte(availabilitySlot.startsAt, clinicDayStart(dayAfter(1))),
            lt(availabilitySlot.startsAt, clinicDayStart(dayAfter(8))),
            openTime(now),
          ),
        )
        .where(working)
        .groupBy(userAccount.id, userAccount.fullName)
        .orderBy(asc(userAccount.fullName)),
    ]);

  const counted = new Map<string, Counts>();
  for (const { day, status, total } of byDay) {
    const row = counted.get(day) ?? noVisits();
    row[status] = total;
    counted.set(day, row);
  }
  /** Every day from the first one on, the empty ones too. */
  const daysFrom = (first: number, length: number) =>
    Array.from({ length }, (_, index) => {
      const day = dayAfter(first + index);
      return { day, ...(counted.get(day) ?? noVisits()) };
    });
  const namesWhere = (can: boolean) =>
    unclosed
      .filter((row) => row.working === can)
      .map(({ name, total }) => ({ name, total }));
  const begun = left.filter((row) => row.startsAt <= now);
  const started = begun.filter((row) => callClosesAt(row) > now).length;
  const patients = joined[0]!;
  const pending = waiting[0]!;

  return {
    today: {
      ...(counted.get(today) ?? noVisits()),
      /** Begun, and the call may still be running: the same limit as `notClosed`. */
      started,
      toCome: left.length - begun.length,
      notClosed: begun.length - started,
      next: left.find((row) => row.startsAt > now)?.startsAt ?? null,
    },
    /** `since`: when the first of the papers that can be checked was sent. */
    pending: { ...pending, since: pending.since ? new Date(pending.since) : null },
    notClosed: {
      total: unclosed.reduce((sum, row) => sum + row.total, 0),
      doctors: namesWhere(true),
      /** Their doctor can no longer close them, so they are the administrator's to cancel. */
      left: namesWhere(false),
    },
    visits: daysFrom(-days, days),
    before: addUp(daysFrom(-2 * days, days)),
    newPatients: { now: patients.now, before: patients.total - patients.now },
    times,
    fields,
    /** Tomorrow and the six days after it. */
    week: {
      days: daysFrom(1, 7).map((row) => ({ day: row.day, booked: row.confirmed })),
      openTimes: doctors.reduce((sum, row) => sum + row.open, 0),
      /** Booked, but not paid in time: their times count among the open ones as well. */
      unpaid: byDay
        .filter((row) => row.day > today)
        .reduce((sum, row) => sum + row.unpaid, 0),
      doctors: doctors.length,
      withoutTime: doctors.filter((row) => row.open === 0).map((row) => row.name),
    },
  };
}

export type AdminOverview = Awaited<ReturnType<typeof adminOverview>>;
