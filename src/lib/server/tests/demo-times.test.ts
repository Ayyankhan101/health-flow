/** The demo doctors always have times to book, for the next thirty days. */
import { spawnSync } from "node:child_process";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { availabilitySlot, userAccount } from "@/db/schema";
import { resetDatabase } from "@/db/testing";
import { addClinicDays, clinicDayKey } from "@/lib/time";
import { addDemoTimes } from "../../../../scripts/demo-times";
import { bookAppointment } from "../appointments";
import { addSlots, freeSlots } from "../doctors";
import { aPatient, aPendingDoctor, aSubmittedReport, anApprovedDoctor } from "./fixtures";

const now = new Date();
const today = clinicDayKey(now);
const inDays = (days: number) => addClinicDays(today, days);
const at = (day: string, time: string) => new Date(`${day}T${time}:00+05:00`);
const aDemoDoctor = (name = "doctor01") =>
  anApprovedDoctor({ email: `${name}@demo.example.test` });

/** The doctor's times by day: { "2027-01-02": ["10:00", "11:00"] }. */
async function timesOf(doctorId: string) {
  const rows = await db
    .select({ startsAt: availabilitySlot.startsAt })
    .from(availabilitySlot)
    .where(eq(availabilitySlot.doctorId, doctorId))
    .orderBy(availabilitySlot.startsAt);
  const days: Record<string, string[]> = {};
  for (const { startsAt } of rows) {
    const clock = startsAt.toLocaleTimeString("en-GB", {
      timeZone: "Asia/Karachi",
      hour: "2-digit",
      minute: "2-digit",
    });
    (days[clinicDayKey(startsAt)] ??= []).push(clock);
  }
  return days;
}

beforeEach(resetDatabase);

describe("addDemoTimes", () => {
  it("gives each demo doctor six times on each of the next thirty days", async () => {
    const doctors = [await aDemoDoctor("doctor01"), await aDemoDoctor("doctor02")];

    expect(await addDemoTimes(now)).toEqual({ doctors: 2, added: 2 * 30 * 6 });

    for (const doctorId of doctors) {
      const days = await timesOf(doctorId);
      expect(Object.keys(days)).toEqual(
        Array.from({ length: 30 }, (_, index) => inDays(index + 1)),
      );
      for (const times of Object.values(days)) {
        expect(times).toEqual(["10:00", "11:00", "12:00", "16:00", "18:00", "20:00"]);
      }
      // The booking page shows 200 at most.
      expect(await freeSlots(doctorId)).toHaveLength(180);
    }
  });

  it("adds only the new day when it runs again a day later", async () => {
    const doctorId = await aDemoDoctor();
    await addDemoTimes(now);

    expect(await addDemoTimes(now)).toEqual({ doctors: 1, added: 0 });
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60_000);
    expect(await addDemoTimes(tomorrow)).toEqual({ doctors: 1, added: 6 });
    expect(Object.keys(await timesOf(doctorId)).at(-1)).toBe(inDays(31));
  });

  it("leaves a day alone that has a time already, free or booked", async () => {
    const doctorId = await aDemoDoctor();
    await addSlots(doctorId, { startsAt: at(inDays(2), "09:15"), durationMinutes: 30 });
    const [slot] = await addSlots(doctorId, {
      startsAt: at(inDays(3), "14:00"),
      durationMinutes: 30,
    });
    const patientId = await aPatient();
    const submissionId = await aSubmittedReport(patientId);
    await bookAppointment(patientId, { slotId: slot!.id, submissionId });

    await addDemoTimes(now);

    const days = await timesOf(doctorId);
    expect(days[inDays(2)]).toEqual(["09:15"]);
    expect(days[inDays(3)]).toEqual(["14:00"]);
    expect(days[inDays(1)]).toHaveLength(6);
    expect(days[inDays(4)]).toHaveLength(6);
  });

  it("gives nothing to a doctor who waits, is suspended or is not a demo doctor", async () => {
    const waiting = await aPendingDoctor({ email: "doctor02@demo.example.test" });
    const suspended = await aDemoDoctor("doctor03");
    await db
      .update(userAccount)
      .set({ active: false })
      .where(eq(userAccount.id, suspended));
    const visitor = await anApprovedDoctor();

    expect(await addDemoTimes(now)).toEqual({ doctors: 0, added: 0 });
    for (const doctorId of [waiting, suspended, visitor]) {
      expect(await timesOf(doctorId)).toEqual({});
    }
  });

  it("does nothing when it is started without DATA_MODE=demo", async () => {
    const doctorId = await aDemoDoctor();
    const { DATABASE_URL, PHONE_ENCRYPTION_KEY, SESSION_SECRET, ...rest } = process.env;
    const start = (settings: Record<string, string | undefined>) =>
      spawnSync("npx", ["tsx", "scripts/demo-times.ts"], {
        encoding: "utf8",
        env: { ...rest, ...settings },
      });

    const refused = start({ DATABASE_URL, PHONE_ENCRYPTION_KEY, SESSION_SECRET });
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain("DATA_MODE=demo");
    expect(await timesOf(doctorId)).toEqual({});

    // The same start works in the demo, so the refusal is what stopped it.
    const demo = start({
      DATA_MODE: "demo",
      DEMO_DATABASE_URL: DATABASE_URL,
      DEMO_PHONE_ENCRYPTION_KEY: PHONE_ENCRYPTION_KEY,
      DEMO_SESSION_SECRET: SESSION_SECRET,
    });
    expect(demo.stdout).toContain("Added 180 open times for 1 demo doctors.");
  }, 30_000);
});
