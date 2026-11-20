import Link from "next/link";
import { redirect } from "next/navigation";
import PatientAuthForm from "@/components/PatientAuthForm";
import PatientLangSwitch from "@/components/PatientLangSwitch";
import { getCurrentPatient } from "@/lib/server/patient-auth";
import { patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function PatientSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const params = await searchParams;
  const locale = resolveLocale(params.lang);
  const copy = patientCopy(locale);

  const patient = await getCurrentPatient();
  if (patient) redirect("/patient");

  return (
    <div
      lang={copy.htmlLang}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10"
    >
      <div className="mb-8">
        <Link
          href="/"
          className="text-sm font-semibold text-[#12813b] dark:text-teal-400"
        >
          ← Healthflow
        </Link>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.authSignupTitle}
        </h1>
      </div>

      <div className="hf-card p-6 sm:p-8">
        <PatientAuthForm mode="signup" locale={locale} />

        <p className="mt-6 text-sm text-stone-500 dark:text-stone-400">
          <Link
            href={`/patient/login?lang=${locale}`}
            className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            {copy.authHaveAccount}
          </Link>
        </p>
      </div>

      <PatientLangSwitch pathname="/patient/signup" search="" locale={locale} />
    </div>
  );
}
