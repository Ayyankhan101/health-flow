import AppointmentSteps from "@/components/AppointmentSteps";
import AutoRefresh from "@/components/AutoRefresh";
import Link from "next/link";
import PatientBookingForm from "@/components/PatientBookingForm";
import PatientDraftActions from "@/components/PatientDraftActions";
import PatientLangSwitch from "@/components/PatientLangSwitch";
import PatientPaymentAction from "@/components/PatientPaymentAction";
import PatientSignOut from "@/components/PatientSignOut";
import { formatDateTime } from "@/components/ui";
import { requirePatientPage } from "@/lib/server/page-auth";
import { listUpcomingAppointments } from "@/lib/server/booking";
import { listDirectory } from "@/lib/server/directory";
import { interpolate, patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { allTemplates, isRtl } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/**
 * Patient dashboard shell (Phase 1: accounts, Phase 2: doctor directory,
 * Phase 3: booking, Phase 4: AI draft, Phase 5: payment, Phase 6: meeting,
 * Phase 7: cross-links — every row links on to the next step: report,
 * checkout, meeting).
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
  const templates = allTemplates().map((template) => ({
    id: template.id,
    name: template.name[locale],
  }));

  return (
    <div
      lang={copy.htmlLang}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className="mx-auto flex min-h-dvh max-w-lg flex-col px-6 py-10 lg:max-w-5xl"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start lg:gap-6">
        <div>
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

          {appointments.some((row) => row.meeting === "waiting") ? <AutoRefresh /> : null}
          <section className="hf-card mt-4 p-6 sm:p-8">
            <h2 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {copy.apptsTitle}
            </h2>

            {appointments.length === 0 ? (
              <p className="mt-3 text-sm leading-relaxed text-stone-500 dark:text-stone-400">
                {copy.apptsEmpty}
              </p>
            ) : null}
            {appointments.length === 0 ? (
              <a href="#book" className="hf-btn hf-btn-sm hf-btn-primary mt-4">
                {copy.bookTitle}
              </a>
            ) : (
              <ul className="mt-3 space-y-3">
                {appointments.map((row) => (
                  <li
                    key={row.appointmentId}
                    className="border-b border-stone-100 pb-3 last:border-b-0 last:pb-0 dark:border-stone-700"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-stone-900 dark:text-stone-100">
                        {row.doctorName}
                      </span>
                      <span className="text-xs text-stone-500 dark:text-stone-400">
                        {formatDateTime(row.scheduledFor, locale)}
                      </span>
                    </div>
                    <AppointmentSteps
                      locale={locale}
                      draftStatus={row.draftStatus}
                      paymentStatus={row.paymentStatus}
                      meeting={row.meeting}
                    />
                    <PatientDraftActions
                      locale={locale}
                      appointmentId={row.appointmentId}
                      status={row.draftStatus}
                      templates={templates}
                    />
                    {row.draftStatus === "ready" ? (
                      <PatientPaymentAction
                        locale={locale}
                        appointmentId={row.appointmentId}
                        status={row.paymentStatus}
                      />
                    ) : null}
                    {/* Phase 7: the dashboard promises "appointments and
                    reports" — a ready draft links to the patient's own
                    read-only report (ownership-gated server-side). */}
                    {row.draftStatus === "ready" && row.reportId ? (
                      <p className="mt-3">
                        <Link
                          href={`/patient/reports/${row.reportId}?lang=${locale}`}
                          className="hf-btn hf-btn-sm hf-btn-ghost"
                        >
                          {copy.repViewLabel}
                        </Link>
                      </p>
                    ) : null}
                    {/* Phase 6: paid unlocks the meeting. The link itself only
                    reaches the client for a paid appointment (the server
                    gates it); without one yet, the honest state is a note. */}
                    {row.draftStatus === "ready" &&
                    row.meeting === "open" &&
                    row.meetingUrl ? (
                      <div className="mt-4 rounded-panel bg-teal-50 p-4 dark:bg-teal-950/40">
                        <p className="text-sm font-semibold text-teal-900 dark:text-teal-200">
                          {copy.meetOpenTitle}
                        </p>
                        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                          {copy.meetOpenNote}
                        </p>
                        <a
                          href={row.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="hf-btn hf-btn-sm hf-btn-primary mt-3"
                        >
                          {copy.meetJoinLabel}
                        </a>
                      </div>
                    ) : row.draftStatus === "ready" && row.meeting === "waiting" ? (
                      <div className="mt-4 rounded-panel bg-stone-50 p-4 dark:bg-stone-800/50">
                        <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          {copy.meetWaitTitle}
                        </p>
                        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
                          {copy.meetPendingNote}
                        </p>
                        <span
                          aria-disabled="true"
                          className="hf-btn hf-btn-sm hf-btn-ghost mt-3 cursor-not-allowed opacity-50"
                        >
                          {copy.meetJoinLabel}
                        </span>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section id="book" className="hf-card mt-4 scroll-mt-6 p-6 sm:p-8 lg:mt-0">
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
      </div>

      <PatientLangSwitch pathname="/patient" search="" locale={locale} />

      <p className="mt-6 text-xs text-stone-600 dark:text-stone-400">{copy.footer}</p>
    </div>
  );
}
