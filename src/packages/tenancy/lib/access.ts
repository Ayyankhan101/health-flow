export type Role = "patient" | "doctor" | "admin";

export type Verification = "pending" | "approved" | "rejected" | "suspended";

export const CONSENT_VERSION = "mvp-2026-12-17";

export interface Actor {
  role: Role;
  verification: Verification | null;
}

/** Only an approved doctor may be booked, consult or prescribe. */
export function canPractise(actor: Actor): boolean {
  return actor.role === "doctor" && actor.verification === "approved";
}

export function homePathFor(role: Role): string {
  if (role === "admin") return "/admin";
  return role === "doctor" ? "/appointments" : "/";
}
