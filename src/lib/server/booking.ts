import { and, asc, eq, gt } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment, doctor, patient } from "@/db/schema";
import { appendAuditTx } from "./audit";
import type { CurrentPatient } from "./patient-auth";

/**
 * Errors are stable codes, not English sentences: the patient dashboard is
 * four-locale, so the client maps each code to localized copy (the same rule
 * patient auth follows) and the server never sends an untranslatable string.
 */
export type BookingError = "doctor_unavailable" | "invalid_time";

export type BookingResult<T> = { ok: true } & T | { ok: false; error: BookingError };

/**
 * The patient books with a doctor from the directory (Phase 3). The account
 * itself is not clinic-scoped (ADR-0008), so the clinic comes from the chosen
 * doctor and the clinic-scoped `patient` row is claimed — or, on first
 * booking, created — for this account. No session or invitation is made here:
 * the AI draft (Phase 4) opens the interview.
 */
export async function bookAppointment(
  account: CurrentPatient,
  input: { doctorId: string; scheduledFor: string },
): Promise<BookingResult<{ appointmentId: string }>> {
  const scheduledFor = new Date(input.scheduledFor);
  if (Number.isNaN(scheduledFor.getTime()) || scheduledFor.getTime() <= Date.now()) {
    return { ok: false, error: "invalid_time" };
  }

  const [chosen] = await db
    .select({ id: doctor.id, clinicId: doctor.clinicId })
    .from(doctor)
    .where(and(eq(doctor.id, input.doctorId), eq(doctor.active, true)))
    .limit(1);
  if (!chosen) {
    return { ok: false, error: "doctor_unavailable" };
  }

  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .select({ id: patient.id })
      .from(patient)
      .where(
        and(eq(patient.accountId, account.id), eq(patient.clinicId, chosen.clinicId)),
      )
      .limit(1);

    const patientId =
      claimed?.id ??
      (
        await tx
          .insert(patient)
          .values({
            clinicId: chosen.clinicId,
            accountId: account.id,
            // The display name is the only identity the account carries;
            // its first word is the patient's first name.
            firstName: account.displayName.trim().split(/\s+/)[0],
          })
          .returning({ id: patient.id })
      )[0].id;

    const [created] = await tx
      .insert(appointment)
      .values({
        clinicId: chosen.clinicId,
        doctorId: chosen.id,
        patientId,
        scheduledFor,
      })
      .returning({ id: appointment.id });

    await appendAuditTx(tx, {
      clinicId: chosen.clinicId,
      actorType: "patient",
      actorId: account.id,
      action: "appointment.booked",
      subjectType: "appointment",
      subjectId: created.id,
      metadata: { doctorId: chosen.id },
    });

    return { ok: true as const, appointmentId: created.id };
  });
}

export interface UpcomingAppointment {
  appointmentId: string;
  doctorName: string;
  scheduledFor: string;
  status: string;
}

/**
 * The dashboard's appointment list (Phase 3): the signed-in account's own
 * future appointments, soonest first, across every clinic it has booked at.
 * Past appointments stay out — they belong to the report history, not to
 * what the patient still has to do.
 */
export async function listUpcomingAppointments(
  account: CurrentPatient,
): Promise<UpcomingAppointment[]> {
  const rows = await db
    .select({
      appointmentId: appointment.id,
      doctorName: doctor.displayName,
      scheduledFor: appointment.scheduledFor,
      status: appointment.status,
    })
    .from(appointment)
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .innerJoin(doctor, eq(appointment.doctorId, doctor.id))
    .where(and(eq(patient.accountId, account.id), gt(appointment.scheduledFor, new Date())))
    .orderBy(asc(appointment.scheduledFor))
    .limit(50);

  return rows.map((row) => ({
    appointmentId: row.appointmentId,
    doctorName: row.doctorName,
    scheduledFor: row.scheduledFor.toISOString(),
    status: row.status,
  }));
}
