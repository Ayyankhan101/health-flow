import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { appointment } from "@/db/schema";
import { appendAuditTx } from "./audit";
import type { CurrentDoctor } from "./auth";

/**
 * Errors are stable codes, never sentences (the rule every patient endpoint
 * follows; the doctor-side form maps them to English copy itself).
 */
export type MeetingError = "appointment_not_found" | "invalid_url";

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
    const [updated] = await tx
      .update(appointment)
      .set({ meetingUrl: url })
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

    return { ok: true as const };
  });
}
