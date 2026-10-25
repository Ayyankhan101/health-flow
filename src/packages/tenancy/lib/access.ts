export type DoctorRole = "doctor" | "admin";

export const CONSENT_VERSION = "pilot-2026-10-23";

export interface DoctorIdentity {
  id: string;
  clinicId: string;
  role: DoctorRole;
}

export interface ClinicScopedResource {
  clinicId: string;
}

/** Every query still filters by clinic in SQL; this is the fast, explicit guard. */
export function canAccessClinic(doctor: DoctorIdentity, clinicId: string): boolean {
  return doctor.clinicId === clinicId;
}

export function canManageClinic(doctor: DoctorIdentity): boolean {
  return doctor.role === "admin";
}

export function assertClinicAccess(
  doctor: DoctorIdentity,
  resource: ClinicScopedResource,
): void {
  if (!canAccessClinic(doctor, resource.clinicId)) {
    throw new Error("Cross-clinic access denied");
  }
}
