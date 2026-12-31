import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { notification, type Role } from "@/db/schema";
import type { Tx } from "./audit";
import { isUuid } from "./doctors";

export type NotificationKind =
  | "appointment_booked"
  | "appointment_paid"
  | "appointment_cancelled"
  | "appointment_lapsed"
  | "appointment_rescheduled"
  | "appointment_missed"
  | "report_attached"
  | "report_changed"
  | "prescription_issued"
  | "prescription_withdrawn"
  | "patient_removed"
  | "doctor_approved"
  | "doctor_rejected"
  | "doctor_suspended";

/** In-app only. A notification names what happened, never anything clinical. */
export async function notify(
  tx: Tx,
  input: { userId: string; kind: NotificationKind; appointmentId?: string | null },
): Promise<void> {
  await tx.insert(notification).values(input);
}

/** The kinds a doctor can open the visit of. */
const DOCTOR_VISIT: readonly string[] = [
  "appointment_booked",
  "appointment_paid",
  "appointment_rescheduled",
  "report_attached",
  "report_changed",
];

/**
 * The page a notice leads to, for the kinds whose page the reader can open. A cancelled
 * visit and a removed patient lead nowhere, so they stay plain text.
 */
export function noticeHref(
  role: Role,
  notice: { kind: string; appointmentId: string | null },
): string | null {
  const { kind, appointmentId } = notice;
  if (!appointmentId) return null;
  if (role === "doctor" && DOCTOR_VISIT.includes(kind))
    return `/appointments/${appointmentId}`;
  if (role === "patient") {
    if (kind === "appointment_missed") return `/appointments/${appointmentId}`;
    if (kind === "appointment_lapsed") return "/doctors";
    if (kind === "prescription_issued" || kind === "prescription_withdrawn") {
      return "/records";
    }
  }
  return null;
}

export async function listNotifications(userId: string, limit = 20) {
  const rows = await db
    .select()
    .from(notification)
    .where(eq(notification.userId, userId))
    .orderBy(desc(notification.createdAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, kind: row.kind as NotificationKind }));
}

/** Only the notices that were on screen: one that came in since has not been seen. */
export async function markNotificationsRead(
  userId: string,
  shown: string[],
): Promise<void> {
  await db
    .update(notification)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notification.userId, userId),
        inArray(notification.id, shown.filter(isUuid)),
        isNull(notification.readAt),
      ),
    );
}
