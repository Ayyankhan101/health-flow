import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment } from "@/db/schema";
import { appendAuditTx } from "./audit";
import type { CurrentDoctor } from "./auth";

/**
 * Errors are stable codes, never sentences (the rule every patient endpoint
 * follows; the doctor-side form maps them to English copy itself).
 */
export type MeetingError = "appointment_not_found" | "invalid_url" | "no_link";

export type MeetingResult = { ok: true } | { ok: false; error: MeetingError };

/** A meeting link leaves the app: only a fetchable scheme may be stored. */
function isMeetingUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Phase 6: the doctor attaches the clinic's external meeting room to one of
 * their clinic's appointments. The write is an UPDATE keyed on the doctor's
 * own clinic, so another clinic's appointment simply does not exist for
 * them; the audit event records the URL because the appointment row itself
 * is mutable.
 */
export async function setMeetingUrl(
  doctor: CurrentDoctor,
  input: { appointmentId: string; url: string },
): Promise<MeetingResult> {
  const url = input.url.trim();
  if (!isMeetingUrl(url)) {
    return { ok: false, error: "invalid_url" };
  }

  return db.transaction(async (tx) => {
    const [current] = await tx
      .select({
        meetingUrl: appointment.meetingUrl,
        meetingOpenedAt: appointment.meetingOpenedAt,
      })
      .from(appointment)
      .where(
        and(eq(appointment.id, input.appointmentId), eq(appointment.clinicId, doctor.clinicId)),
      )
      .limit(1);
    if (!current) {
      return { ok: false, error: "appointment_not_found" };
    }

    // A different link closes the meeting: the doctor re-confirms before the
    // patient is sent anywhere. Saving the same link again changes nothing.
    const closesMeeting = current.meetingOpenedAt !== null && current.meetingUrl !== url;

    const [updated] = await tx
      .update(appointment)
      .set(closesMeeting ? { meetingUrl: url, meetingOpenedAt: null } : { meetingUrl: url })
      .where(
        and(eq(appointment.id, input.appointmentId), eq(appointment.clinicId, doctor.clinicId)),
      )
      .returning({ id: appointment.id, clinicId: appointment.clinicId });
    if (!updated) {
      return { ok: false, error: "appointment_not_found" };
    }

    await appendAuditTx(tx, {
      clinicId: updated.clinicId,
      actorType: "doctor",
      actorId: doctor.id,
      action: "appointment.meeting_set",
      subjectType: "appointment",
      subjectId: updated.id,
      metadata: { url },
    });

    if (closesMeeting) {
      await appendAuditTx(tx, {
        clinicId: updated.clinicId,
        actorType: "doctor",
        actorId: doctor.id,
        action: "appointment.meeting_closed",
        subjectType: "appointment",
        subjectId: updated.id,
      });
    }

    return { ok: true as const };
  });
}

/**
 * The doctor's go-ahead (open) or withdrawal (close) of the meeting. Opening needs
 * a saved link. The write is keyed on the doctor's own clinic, so another clinic's
 * appointment simply does not exist for them. Even when open, the patient only
 * ever receives the link for a paid appointment (see listUpcomingAppointments).
 */
export async function setMeetingOpen(
  doctor: CurrentDoctor,
  input: { appointmentId: string; open: boolean },
): Promise<MeetingResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: appointment.id, clinicId: appointment.clinicId, meetingUrl: appointment.meetingUrl })
      .from(appointment)
      .where(and(eq(appointment.id, input.appointmentId), eq(appointment.clinicId, doctor.clinicId)))
      .limit(1);
    if (!row) return { ok: false, error: "appointment_not_found" };
    if (input.open && !row.meetingUrl) return { ok: false, error: "no_link" };

    await tx
      .update(appointment)
      .set({ meetingOpenedAt: input.open ? new Date() : null })
      .where(eq(appointment.id, row.id));

    await appendAuditTx(tx, {
      clinicId: row.clinicId,
      actorType: "doctor",
      actorId: doctor.id,
      action: input.open ? "appointment.meeting_opened" : "appointment.meeting_closed",
      subjectType: "appointment",
      subjectId: row.id,
    });

    return { ok: true as const };
  });
}
