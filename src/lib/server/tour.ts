import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { doctor } from "@/db/schema";

/**
 * Records that the doctor has seen the first-run dashboard tour.
 *
 * Idempotent by construction: the update only matches while the column is
 * still null, so replaying the tour (or racing two tabs) can never move the
 * original record — a doctor who has seen it once is not re-taught on every
 * sign-in, and a replay does not masquerade as a fresh first run.
 */
export async function completeDoctorTour(doctorId: string): Promise<void> {
  await db
    .update(doctor)
    .set({ tourCompletedAt: new Date() })
    .where(and(eq(doctor.id, doctorId), isNull(doctor.tourCompletedAt)));
}

/** Whether this doctor has ever completed (or skipped) the tour. */
export async function hasCompletedTour(doctorId: string): Promise<boolean> {
  const [row] = await db
    .select({ tourCompletedAt: doctor.tourCompletedAt })
    .from(doctor)
    .where(eq(doctor.id, doctorId))
    .limit(1);

  return row ? row.tourCompletedAt !== null : false;
}
