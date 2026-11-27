import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { clinic } from "@/db/schema";
import { dialHref } from "@/lib/tel";
import { appendAuditTx } from "./audit";
import type { CurrentDoctor } from "./auth";

export interface ClinicSettings {
  name: string;
  phone: string | null;
}

export async function getClinicSettings(doctorContext: CurrentDoctor): Promise<ClinicSettings> {
  const [row] = await db
    .select({ name: clinic.name, phone: clinic.phone })
    .from(clinic)
    .where(eq(clinic.id, doctorContext.clinicId))
    .limit(1);
  return { name: row?.name ?? "", phone: row?.phone ?? null };
}

export type UpdateClinicPhoneResult =
  | { ok: true; phone: string | null }
  | { ok: false; error: "forbidden" | "invalid" };

/**
 * The number patients see on the "Call the clinic" button. Blank clears it.
 * Only the clinic admin may change it, and the change is audited.
 */
export async function updateClinicPhone(
  doctorContext: CurrentDoctor,
  input: string,
): Promise<UpdateClinicPhoneResult> {
  if (doctorContext.role !== "admin") return { ok: false, error: "forbidden" };

  const phone = input.trim();
  if (phone.length > 40) return { ok: false, error: "invalid" };
  if (phone.length > 0 && dialHref(phone) === null) return { ok: false, error: "invalid" };

  const stored = phone.length > 0 ? phone : null;
  await db.transaction(async (tx) => {
    await tx.update(clinic).set({ phone: stored }).where(eq(clinic.id, doctorContext.clinicId));
    await appendAuditTx(tx, {
      clinicId: doctorContext.clinicId,
      actorType: "doctor",
      actorId: doctorContext.id,
      action: "clinic.phone_updated",
      subjectType: "clinic",
      subjectId: doctorContext.clinicId,
      metadata: { cleared: stored === null },
    });
  });
  return { ok: true, phone: stored };
}
