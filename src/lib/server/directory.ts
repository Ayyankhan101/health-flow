import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { doctor } from "@/db/schema";

export interface DirectoryDoctor {
  id: string;
  displayName: string;
  speciality: string | null;
}

/**
 * The patient-facing doctor directory (Phase 2): a read-only list of active
 * doctors with their name and speciality, ordered by name. A patient account
 * is not clinic-scoped (ADR-0008), so the list spans clinics — a booking
 * derives its clinic from the doctor the patient picks. Inactive doctors are
 * never listed, and nothing but these three fields leaves the database.
 */
export async function listDirectory(): Promise<DirectoryDoctor[]> {
  return db
    .select({
      id: doctor.id,
      displayName: doctor.displayName,
      speciality: doctor.speciality,
    })
    .from(doctor)
    .where(eq(doctor.active, true))
    .orderBy(asc(doctor.displayName));
}
