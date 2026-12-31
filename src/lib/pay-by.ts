import { translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { clinicClock } from "./time";

/** What a patient is told about the time of a visit that is not paid, while it can be lost. */
export function payByText(
  visit: { payBy: Date | null; lapsed: boolean },
  locale: Locale,
): string | null {
  const t = translator(locale);
  if (visit.payBy) return t("payBy").replace("{time}", clinicClock(visit.payBy, locale));
  return visit.lapsed ? t("payLate") : null;
}
