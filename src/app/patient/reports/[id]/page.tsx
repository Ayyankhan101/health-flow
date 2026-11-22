import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTime } from "@/components/ui";
import { requirePatientPage } from "@/lib/server/page-auth";
import { getPatientReportView } from "@/lib/server/reports";
import { interpolate, patientCopy } from "@/i18n/patient";
import { resolveLocale } from "@/i18n/locale";
import { SECTION_LABELS, SECTIONS, isRtl, isLocale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/**
 * Phase 7 (cross-links): the patient's own read-only report. Ownership is
 * enforced in `getPatientReportView` (report → session → appointment →
 * patient → account), so a foreign id simply 404s. The items render plain —
 * corrections belong to the clinic, not to the patient — and the same
 * non-diagnostic disclaimer the doctor sees closes the page.
 */
export default async function PatientReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const patient = await requirePatientPage();
  const { id } = await params;
  const query = await searchParams;

  const view = await getPatientReportView(patient, id);
  if (!view) notFound();

  const locale = resolveLocale(query.lang);
  const copy = patientCopy(locale);
  // The report keeps its own interview language for the clinical content;
  // the page chrome follows the viewer's chosen language.
  const contentLocale = isLocale(view.locale) ? view.locale : "en";
  const transcriptById = new Map(view.transcript.map((line) => [line.id, line.text]));
  const contentSections = SECTIONS.filter((section) => section !== "G");
  const missing = view.items.filter((item) => item.section === "G");

  return (
    <div
      lang={copy.htmlLang}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className="mx-auto max-w-2xl px-6 py-10"
    >
      <Link
        href={`/patient?lang=${locale}`}
        className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200"
      >
        {copy.repBackLabel}
      </Link>

      {view.redFlag ? (
        <div className="mt-4 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950 p-4">
          <p className="text-sm leading-relaxed text-red-800 dark:text-red-400">
            {copy.repRedFlagNote}
          </p>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="hf-label">{copy.repTitle}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            {view.patientName}
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {formatDateTime(view.scheduledFor, locale)} · {view.doctorName}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-full bg-teal-50 dark:bg-teal-950 px-2.5 py-1 text-teal-800 dark:text-teal-300">
            {interpolate(copy.repVerified, { count: view.quality.verified })}
          </span>
          <span className="rounded-full bg-amber-50 dark:bg-amber-950 px-2.5 py-1 text-amber-800 dark:text-amber-300">
            {interpolate(copy.repUnverified, { count: view.quality.unverified })}
          </span>
          <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2.5 py-1 text-stone-500 dark:text-stone-400">
            {interpolate(copy.repNotProvided, { count: view.quality.notProvided })}
          </span>
        </div>
      </div>

      <article className="hf-card mt-5 p-6 sm:p-8">
        <header className="border-b border-stone-100 dark:border-stone-800 pb-4">
          <p className="text-xs font-medium tracking-[0.18em] text-teal-800 dark:text-teal-300 uppercase">
            Healthflow · {copy.repTitle}
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {interpolate(copy.repItemCount, { count: view.quality.total })}
          </p>
        </header>

        {contentSections.map((section) => {
          const items = view.items.filter((item) => item.section === section);
          if (items.length === 0) return null;
          return (
            <section key={section} className="mt-6">
              <h2 className="text-sm font-semibold tracking-wide text-stone-900 dark:text-stone-100">
                {section}. {SECTION_LABELS[section][contentLocale]}
              </h2>
              <div className="mt-2">
                {items.map((item) => {
                  const quote = item.sourceUtteranceId
                    ? transcriptById.get(item.sourceUtteranceId)
                    : undefined;
                  return (
                    <div
                      key={item.id}
                      className="border-b border-stone-100 dark:border-stone-800 py-3 last:border-0"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <p className="min-w-40 text-xs font-medium tracking-wide text-stone-500 dark:text-stone-400 uppercase">
                          {item.label}
                        </p>
                        <p
                          className={`flex-1 text-sm ${
                            item.status === "not_provided"
                              ? "text-stone-400"
                              : "text-stone-900 dark:text-stone-100"
                          }`}
                        >
                          {item.value}
                        </p>
                      </div>
                      {quote ? (
                        <p className="mt-1 border-s-2 border-stone-200 dark:border-stone-700 ps-3 text-xs leading-relaxed text-stone-400 italic">
                          &ldquo;{quote}&rdquo;
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {missing.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-sm font-semibold tracking-wide text-stone-900 dark:text-stone-100">
              G. {SECTION_LABELS.G[contentLocale]}
            </h2>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">{copy.repMissingNote}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {Array.from(new Set(missing.map((item) => item.label))).map((label) => (
                <li
                  key={label}
                  className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] text-stone-500 dark:bg-stone-800 dark:text-stone-400"
                >
                  {label}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-8 border-t border-stone-100 dark:border-stone-800 pt-4 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          {view.disclaimer}
        </p>
      </article>

      <details className="hf-card mt-4 p-6">
        <summary className="cursor-pointer text-sm font-medium text-stone-700 dark:text-stone-300">
          {interpolate(copy.repTranscriptLabel, { count: view.transcript.length })}
        </summary>
        <ol className="mt-4 space-y-3">
          {view.transcript.map((line) => (
            <li key={line.id} className="text-sm text-stone-600 dark:text-stone-400">
              <span className="me-2 font-mono text-[11px] text-stone-400">{line.seq}</span>
              {line.text}
            </li>
          ))}
          {view.transcript.length === 0 ? (
            <li className="text-sm text-stone-400">{copy.repTranscriptEmpty}</li>
          ) : null}
        </ol>
      </details>
    </div>
  );
}
