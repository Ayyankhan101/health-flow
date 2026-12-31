export type Role = "patient" | "doctor" | "admin";

export type Verification = "pending" | "approved" | "rejected" | "suspended";

/** Changes with every change of the consent text, so that each patient is asked again. */
export const CONSENT_VERSION = "mvp-2026-12-31";

/** The outside companies the consent text names, by their name in the settings. */
export const CONSENT_COMPANIES = { azure: "Microsoft Azure", groq: "Groq" } as const;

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
  return role === "doctor" ? "/dashboard" : "/";
}
