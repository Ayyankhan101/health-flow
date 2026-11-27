import { patientAccountsEnabled } from "@/lib/features";
import { NextResponse } from "next/server";
import type { CurrentDoctor } from "./auth";
import { getCurrentDoctor, rotateSessionIfDue } from "./auth";
import type { CurrentPatient } from "./patient-auth";
import { getCurrentPatient, rotatePatientSessionIfDue } from "./patient-auth";

export const NO_STORE = {
  "cache-control": "no-store, max-age=0",
  "x-robots-tag": "noindex",
} as const;

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function userAgent(request: Request): string {
  return request.headers.get("user-agent") ?? "unknown";
}

export async function requireDoctorApi(): Promise<
  { ok: true; doctor: CurrentDoctor } | { ok: false; response: NextResponse }
> {
  const doctor = await getCurrentDoctor();
  if (!doctor) {
    return { ok: false, response: json({ error: "Not signed in" }, 401) };
  }
  // Only here (a route handler) can cookies be written, so rotation lives on
  // authenticated requests. The rotation above this line is a no-op until the
  // session is past half-life.
  await rotateSessionIfDue();
  return { ok: true, doctor };
}

/**
 * Patient-session counterpart of requireDoctorApi: the two sessions use
 * different cookies, so a patient endpoint must never accept a doctor cookie
 * (nor the reverse).
 */
export async function requirePatientApi(): Promise<
  { ok: true; patient: CurrentPatient } | { ok: false; response: NextResponse }
> {
  const patient = await getCurrentPatient();
  if (!patient) {
    return { ok: false, response: json({ error: "Not signed in" }, 401) };
  }
  await rotatePatientSessionIfDue();
  return { ok: true, patient };
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

/** A 404 for the patient-account API while the accounts are switched off. */
export function patientAccountsGate(): Response | null {
  return patientAccountsEnabled() ? null : json({ error: "not_found" }, 404);
}
