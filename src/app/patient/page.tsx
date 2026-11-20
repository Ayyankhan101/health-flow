import PatientBookingForm from "@/components/PatientBookingForm";
import PatientLangSwitch from "@/components/PatientLangSwitch";
import PatientSignOut from "@/components/PatientSignOut";
import { formatDateTime } from "@/components/ui";
import { requirePatientPage } from "@/lib/server/page-auth";
import { listUpcomingAppointments } from "@/lib/server/booking";
import { listDirectory } from "@/lib/server/directory";
import { interpolate, patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/**
 * Patient dashboard shell (Phase 1: accounts, Phase 2: doctor directory,
 * Phase 3: booking). AI draft, payment and meeting steps land on top of this
 * in later phases.
 */
export default async function PatientDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const params = await searchParams;
  const locale = resolveLocale(params.lang);
  const copy = patientCopy(locale);

  const patient = await requirePatientPage();
  const doctors = await listDirectory();
  const appointments = await listUpcomingAppointments(patient);

  return (
    <div
      lang={copy.htmlLang}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className="mx-auto flex min-h-dvh max-w-lg flex-col px-6 py-10"
    >
      <div className="hf-card p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {interpolate(copy.dashTitle, { name: patient.displayName })}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
          {copy.dashSubtitle}
        </p>

        <div className="mt-6">
          <PatientSignOut locale={locale} />
        </div>
      </div>

      <section className="hf-card mt-4 p-6 sm:p-8">
        <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.apptsTitle}
        </h2>

        {appointments.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-stone-500 dark:text-stone-400">
            {copy.apptsEmpty}
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {appointments.map((row) => (
              <li
                key={row.appointmentId}
                className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-3 last:border-b-0 last:pb-0 dark:border-stone-700"
              >
                <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {row.doctorName}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {formatDateTime(row.scheduledFor, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="hf-card mt-4 p-6 sm:p-8">
        <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {copy.dirTitle}
        </h2>

        {doctors.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-stone-500 dark:text-stone-400">
            {copy.dirEmpty}
          </p>
        ) : (
          <>
            <ul className="mt-3 space-y-3">
              {doctors.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-baseline justify-between gap-3 border-b border-stone-100 pb-3 last:border-b-0 last:pb-0 dark:border-stone-700"
                >
                  <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                    {doc.displayName}
                  </span>
                  {doc.speciality ? (
                    <span className="text-xs text-stone-500 dark:text-stone-400">
                      {doc.speciality}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>

            <PatientBookingForm locale={locale} doctors={doctors} />
          </>
        )}
      </section>

      <PatientLangSwitch pathname="/patient" search="" locale={locale} />

      <p className="mt-6 text-xs text-stone-400">{copy.footer}</p>
    </div>
  );
}
