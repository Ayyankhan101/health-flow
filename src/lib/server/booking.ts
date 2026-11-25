import { and, asc, eq, gt, isNotNull, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  appointment,
  doctor,
  interviewSession,
  patient,
  payment as paymentTable,
  report as reportTable,
} from "@/db/schema";
import { appendAuditTx } from "./audit";
import { FINISHED_STATUSES } from "./draft";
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
  /**
   * Where the AI draft (Phase 4) stands: `pending` — nothing answered yet
   * (no session, or a session still at the consent gate), `started` — the
   * interview is running, `ready` — a report exists for the doctor,
   * `closed` — the interview is over but produced no report (escalated,
   * abandoned, or completed without assembly), so there is nothing left to
   * open; openDraft would refuse it with already_finished.
   */
  draftStatus: "pending" | "started" | "ready" | "closed";
  /**
   * Where the checkout (Phase 5) stands: `none` — nothing owed or started
   * (only possible alongside a ready draft, since that is the gate),
   * `pending` — a checkout was opened, `failed` — the provider refused the
   * last attempt, `succeeded` — paid, which unlocks the meeting step.
   */
  paymentStatus: "none" | "pending" | "failed" | "succeeded";
  /**
   * Where the meeting stands for the patient. `none`: not paid yet, nothing to
   * show. `waiting`: paid, but the doctor has not given the go-ahead (no link, or a
   * link not yet opened). `open`: the doctor opened it, so Join is active.
   */
  meeting: "none" | "waiting" | "open";
  /**
   * The clinic's external meeting room, only while `meeting` is `open`. The gates
   * are enforced here, not in the UI: an unpaid appointment, or one the doctor has
   * not opened, never carries the link out of the server.
   */
  meetingUrl: string | null;
  /**
   * The assembled report for this appointment, or null (Phase 7). The
   * dashboard uses it as the cross-link into the patient's read-only report
   * view; it is the same report row `draftStatus: "ready"` is derived from.
   */
  reportId: string | null;
}

/**
 * The dashboard's appointment list (Phase 3/4): the signed-in account's own
 * upcoming appointments, soonest first, across every clinic it has booked at,
 * with each appointment's draft status. An appointment stays for a few hours after
 * its scheduled time, and while its meeting is open; older ones belong to the report
 * history, not to what the patient still has to do.
 */
/** How long after its scheduled time an appointment stays on the dashboard. */
const RECENT_WINDOW_MS = 6 * 60 * 60 * 1000;

function meetingFor(row: {
  paymentStatus: string | null;
  meetingUrl: string | null;
  meetingOpenedAt: Date | null;
}): { meeting: "none" | "waiting" | "open"; meetingUrl: string | null } {
  if (row.paymentStatus !== "succeeded") return { meeting: "none", meetingUrl: null };
  if (row.meetingUrl && row.meetingOpenedAt) return { meeting: "open", meetingUrl: row.meetingUrl };
  return { meeting: "waiting", meetingUrl: null };
}

export async function listUpcomingAppointments(
  account: CurrentPatient,
): Promise<UpcomingAppointment[]> {
  const rows = await db
    .select({
      appointmentId: appointment.id,
      doctorName: doctor.displayName,
      scheduledFor: appointment.scheduledFor,
      status: appointment.status,
      sessionStatus: interviewSession.status,
      reportId: reportTable.id,
      paymentStatus: paymentTable.status,
      meetingUrl: appointment.meetingUrl,
      meetingOpenedAt: appointment.meetingOpenedAt,
    })
    .from(appointment)
    .innerJoin(patient, eq(appointment.patientId, patient.id))
    .innerJoin(doctor, eq(appointment.doctorId, doctor.id))
    .leftJoin(interviewSession, eq(interviewSession.appointmentId, appointment.id))
    .leftJoin(reportTable, eq(reportTable.interviewSessionId, interviewSession.id))
    .leftJoin(paymentTable, eq(paymentTable.appointmentId, appointment.id))
    .where(
      and(
        eq(patient.accountId, account.id),
        // Still listed for a few hours after the scheduled time (that is when the
        // patient needs Join), and for as long as the doctor keeps the meeting open.
        or(
          gt(appointment.scheduledFor, new Date(Date.now() - RECENT_WINDOW_MS)),
          isNotNull(appointment.meetingOpenedAt),
        ),
      ),
    )
    .orderBy(asc(appointment.scheduledFor))
    .limit(50);

  return rows.map((row) => ({
    appointmentId: row.appointmentId,
    doctorName: row.doctorName,
    scheduledFor: row.scheduledFor.toISOString(),
    status: row.status,
    // A report beats everything: ready. Then a finished session with no
    // report is closed, never pending — pending offers a Start button that
    // openDraft would refuse with already_finished. An interview still
    // running is started; anything else (no session, or at the consent
    // gate) is pending.
    draftStatus: row.reportId
      ? ("ready" as const)
      : row.sessionStatus && FINISHED_STATUSES.has(row.sessionStatus)
        ? ("closed" as const)
        : row.sessionStatus === "in_progress"
          ? ("started" as const)
          : ("pending" as const),
    // payment.appointment_id is unique, so this join cannot duplicate a row.
    paymentStatus:
      row.paymentStatus === "pending" ||
      row.paymentStatus === "failed" ||
      row.paymentStatus === "succeeded"
        ? row.paymentStatus
        : ("none" as const),
    ...meetingFor(row),
    reportId: row.reportId,
  }));
}
