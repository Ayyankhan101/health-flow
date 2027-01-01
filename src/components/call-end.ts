import { translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";

/** Once the server says one of these, asking again cannot help. */
export const FINAL = new Set([
  "call_over",
  "not_confirmed",
  "visit_completed",
  "visit_cancelled",
  "doctor_not_approved",
  "not_found",
  "not_signed_in",
  "forbidden",
]);

/** Why the camera or microphone could not be used: none found, not allowed, no way. */
export function mediaProblem(error: unknown, locale: Locale): string {
  const t = translator(locale);
  const name = (error as { name?: string } | null)?.name;
  // There is no `navigator.mediaDevices`, as in the browser inside some other apps.
  if (name === "TypeError") return t("noCallsHere");
  return name === "NotFoundError" || name === "DevicesNotFoundError"
    ? t("noDevice")
    : t("noMedia");
}
