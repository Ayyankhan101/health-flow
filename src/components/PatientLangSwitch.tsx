"use client";

import { useRouter } from "next/navigation";
import { LOCALES, type Locale } from "@/packages/clinical-protocol";
import { patientCopy } from "@/i18n/patient";

/**
 * Four-language switcher for the patient screens. It swaps `?lang=` through
 * the router so the page re-renders in the new locale while any text already
 * typed into the form survives (client navigation, no full reload). Other
 * query parameters — such as the verify page's `email` — are preserved.
 */
export default function PatientLangSwitch({
  pathname,
  search,
  locale,
}: {
  pathname: string;
  search: string;
  locale: Locale;
}) {
  const router = useRouter();

  function pick(code: Locale) {
    const params = new URLSearchParams(search);
    params.set("lang", code);
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div
      className="mt-6 flex flex-wrap gap-2"
      role="group"
      aria-label={patientCopy(locale).chooseLanguage}
    >
      {LOCALES.map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => pick(code)}
          aria-pressed={locale === code}
          className={
            locale === code
              ? "min-h-12 rounded-full bg-teal-800 px-5 text-base font-semibold text-white"
              : "min-h-12 rounded-full bg-stone-100 px-5 text-base font-semibold text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700"
          }
        >
          {patientCopy(code).languageName}
        </button>
      ))}
    </div>
  );
}
