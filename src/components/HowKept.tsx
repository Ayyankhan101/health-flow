import { translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";

/** Where the patient's records are, and how they reach a doctor: nothing is sent by link. */
export default function HowKept({ locale }: { locale: Locale }) {
  const t = translator(locale);
  return (
    <details className="how-kept noprint">
      <summary>{t("howKeptTitle")}</summary>
      <ul>
        <li>{t("howKeptSaved")}</li>
        <li>{t("howKeptLink")}</li>
        <li>{t("howKeptPaid")}</li>
        <li>{t("howKeptDoctors")}</li>
        <li>{t("howKeptYou")}</li>
      </ul>
    </details>
  );
}
