import Link from "next/link";
import { notFound } from "next/navigation";
import ReportItemRow from "@/components/ReportItemRow";
import ReviewButton from "@/components/ReviewButton";
import { Badge, formatDateTime } from "@/components/ui";
import { requireDoctorPage } from "@/lib/server/page-auth";
import { getReportView } from "@/lib/server/reports";
import { SECTION_LABELS, SECTIONS, isLocale } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const doctor = await requireDoctorPage();
  const { id } = await params;
  const view = await getReportView(doctor, id);
  if (!view) notFound();

  const locale = isLocale(view.locale) ? view.locale : "en";
  const transcriptById = new Map(view.transcript.map((line) => [line.id, line.text]));
  const contentSections = SECTIONS.filter((section) => section !== "G");
  const missing = view.items.filter((item) => item.section === "G");
  const reviewed = view.status === "reviewed";

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/clinic" className="text-sm text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200">
          ← Appointments
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone={reviewed ? "teal" : "amber"}>
            {reviewed ? "Reviewed" : "Awaiting review"}
          </Badge>
          <ReviewButton reportId={view.id} reviewed={reviewed} />
        </div>
      </div>

      {view.redFlag ? (
        <div className="mt-4 rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950 p-4">
          <p className="text-sm font-semibold text-red-800 dark:text-red-400">
            Red flag: {view.redFlag.ruleId.replace(/_/g, " ")} ({view.redFlag.severity})
          </p>
          <p className="mt-1 text-xs text-red-700 dark:text-red-400">
            The patient was directed to emergency or urgent care during the interview.
          </p>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="hf-label">Pre-consultation report</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            {view.patientName}
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {formatDateTime(view.scheduledFor)} · {view.doctorName} · language: {view.locale}
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="rounded-full bg-teal-50 dark:bg-teal-950 px-2.5 py-1 text-teal-800 dark:text-teal-300">
            {view.quality.verified} verified
          </span>
          <span className="rounded-full bg-amber-50 dark:bg-amber-950 px-2.5 py-1 text-amber-800 dark:text-amber-300">
            {view.quality.unverified} unverified
          </span>
          <span className="rounded-full bg-stone-100 dark:bg-stone-800 px-2.5 py-1 text-stone-500 dark:text-stone-400">
            {view.quality.notProvided} not provided
          </span>
        </div>
      </div>

      <article className="hf-card mt-5 p-6 sm:p-8">
        <header className="border-b border-stone-100 dark:border-stone-800 pb-4">
          <p className="text-xs font-medium tracking-[0.18em] text-teal-800 dark:text-teal-300 uppercase">
            Healthflow · pre-consultation report
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Reported history · {view.quality.total} items
          </p>
        </header>

        {contentSections.map((section) => {
          const items = view.items.filter((item) => item.section === section);
          if (items.length === 0) return null;
          return (
            <section key={section} className="mt-6">
              <h2 className="text-sm font-semibold tracking-wide text-stone-900 dark:text-stone-100">
                {section}. {SECTION_LABELS[section][locale]}
              </h2>
              <div className="mt-2">
                {items.map((item) => (
                  <ReportItemRow
                    key={item.id}
                    reportId={view.id}
                    item={{
                      id: item.id,
                      label: item.label,
                      value: item.value,
                      status: item.status,
                      verified: item.verified,
                      sourceQuote: item.sourceUtteranceId
                        ? transcriptById.get(item.sourceUtteranceId)
                        : undefined,
                      revisions: item.revisions,
                    }}
                  />
                ))}
              </div>
            </section>
          );
        })}

        {missing.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-sm font-semibold tracking-wide text-stone-900 dark:text-stone-100">
              G. {SECTION_LABELS.G[locale]}
            </h2>
            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
              These questions were not answered. They were not inferred or filled in.
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {Array.from(new Set(missing.map((item) => item.label))).map((label) => (
                <li key={label}>
                  <Badge tone="neutral">{label}</Badge>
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
          Transcript ({view.transcript.length} patient turns)
        </summary>
        <ol className="mt-4 space-y-3">
          {view.transcript.map((line) => (
            <li key={line.id} className="text-sm text-stone-600 dark:text-stone-400">
              <span className="me-2 font-mono text-[11px] text-stone-400">{line.seq}</span>
              {line.text}
            </li>
          ))}
          {view.transcript.length === 0 ? (
            <li className="text-sm text-stone-400">No transcript retained.</li>
          ) : null}
        </ol>
      </details>
    </div>
  );
}
