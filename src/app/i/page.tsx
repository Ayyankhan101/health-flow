import Link from "next/link";
import PatientEntryForm from "@/components/PatientEntryForm";
import PatientLangSwitch from "@/components/PatientLangSwitch";
import { patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function PatientEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang } = await searchParams;
  const locale = resolveLocale(lang);
  const copy = patientCopy(locale);

  return (
    <div
      lang={copy.htmlLang}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6"
    >
      <Link href="/" className="mb-6 text-sm font-semibold text-[#12813b]">
        ← Healthflow
      </Link>
      <div className="hf-card p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.entryTitle}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
          {copy.entryBody}
        </p>
        <div className="mt-6">
          <PatientEntryForm
            copy={{
              label: copy.entryCodeLabel,
              placeholder: copy.entryCodePlaceholder,
              open: copy.entryOpen,
              badCode: copy.entryBadCode,
            }}
          />
        </div>
        <PatientLangSwitch pathname="/i" search="" locale={locale} />
        <p className="mt-6 text-xs text-stone-600 dark:text-stone-400">{copy.footer}</p>
      </div>
    </div>
  );
}
