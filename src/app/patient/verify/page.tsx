import Link from "next/link";
import PatientAuthForm from "@/components/PatientAuthForm";
import PatientLangSwitch from "@/components/PatientLangSwitch";
import { patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/**
 * E-mail verification step between signup and sign-in. The address travels in
 * the query string (it is not a secret — the six-digit code is), so a refresh
 * or a back-navigation keeps the form working.
 */
export default async function PatientVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string; email?: string }>;
}) {
  const params = await searchParams;
  const locale = resolveLocale(params.lang);
  const copy = patientCopy(locale);
  const email = params.email?.trim() || undefined;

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
          {copy.authVerifyTitle}
        </h1>
      </div>

      <div className="hf-card p-6 sm:p-8">
        <PatientAuthForm mode="verify" locale={locale} email={email} />

        <p className="mt-6 text-sm text-stone-500 dark:text-stone-400">
          <Link
            href={`/patient/signup?lang=${locale}`}
            className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            {copy.authNeedAccount}
          </Link>
        </p>
      </div>

      <PatientLangSwitch
        pathname="/patient/verify"
        search={email ? `email=${encodeURIComponent(email)}` : ""}
        locale={locale}
      />
    </div>
  );
}
