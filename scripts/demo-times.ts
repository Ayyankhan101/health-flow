import { pathToFileURL } from "node:url";
import { and, eq, sql } from "drizzle-orm";
import { db, getPool } from "../src/db/client";
import { availabilitySlot, doctorProfile, userAccount } from "../src/db/schema";
import { addSlots } from "../src/lib/server/doctors";
import { addClinicDays, clinicDayKey } from "../src/lib/time";
import { demoDatabaseUrl } from "./demo-records";

/**
 * Keeps times to book open for the demo doctors, so the demo never ends in "No open
 * times". Each approved demo doctor gets six times on every one of the next thirty days
 * that has none. A day with a time, free or booked, stays as it is.
 *
 *   npx tsx scripts/demo-times.ts
 *
 * Runs only with DATA_MODE=demo, on the demo database of the app's own settings. The
 * server runs it every night: deploy/hostinger/healthflow-demo-times.timer.
 */
const DEMO_ADDRESS = "@demo.example.test";
/** With six times a day this stays under the 200 the booking page shows. */
const DAYS_AHEAD = 30;
const TIMES = ["10:00", "11:00", "12:00", "16:00", "18:00", "20:00"];
const VISIT_MINUTES = 20;

export async function addDemoTimes(now: Date = new Date()) {
  const approved = await db
    .select({ id: userAccount.id, email: userAccount.email })
    .from(userAccount)
    .innerJoin(doctorProfile, eq(doctorProfile.userId, userAccount.id))
    .where(and(eq(doctorProfile.status, "approved"), eq(userAccount.active, true)));
  // The address is sealed in the database, so it is compared here.
  const doctors = approved.filter(({ email }) => email?.endsWith(DEMO_ADDRESS));

  const today = clinicDayKey(now);
  let added = 0;
  for (const { id } of doctors) {
    const rows = await db
      .select({ startsAt: availabilitySlot.startsAt })
      .from(availabilitySlot)
      .where(
        and(
          eq(availabilitySlot.doctorId, id),
          sql`${availabilitySlot.startsAt} > ${now.toISOString()}::timestamptz`,
        ),
      );
    const taken = new Set(rows.map(({ startsAt }) => clinicDayKey(startsAt)));
    for (let ahead = 1; ahead <= DAYS_AHEAD; ahead += 1) {
      const day = addClinicDays(today, ahead);
      if (taken.has(day)) continue;
      for (const time of TIMES) {
        const startsAt = new Date(`${day}T${time}:00+05:00`);
        await addSlots(id, { startsAt, durationMinutes: VISIT_MINUTES }, now);
        added += 1;
      }
    }
  }
  return { doctors: doctors.length, added };
}

async function main() {
  const { hostname, pathname } = new URL(demoDatabaseUrl());
  console.log(`Target database: ${hostname}${pathname}`);
  const { doctors, added } = await addDemoTimes();
  console.log(`Added ${added} open times for ${doctors} demo doctors.`);
}

// Only when started by itself: the test imports this file.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main()
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => getPool().end());
}
