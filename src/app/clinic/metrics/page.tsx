import { requireDoctorPage } from "@/lib/server/page-auth";
import { clinicMetrics } from "@/lib/server/reports";
import { Stat } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MetricsPage() {
  const doctor = await requireDoctorPage();
  const metrics = await clinicMetrics(doctor);

  const completion = metrics.total === 0 ? 0 : Math.round((metrics.completed / metrics.total) * 100);
  const verified = Math.round(metrics.averageVerifiedRatio * 100);

  return (
    <div>
      <p className="hf-label">Pilot</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">Pilot metrics</h1>
      <p className="mt-1 max-w-2xl text-sm text-stone-500 dark:text-stone-400">
        What the pilot measures in your document: interview completion, report quality and doctor
        correction load.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Interviews" value={metrics.total} hint="All time" />
        <Stat label="Completed" value={`${completion}%`} hint={`${metrics.completed} of ${metrics.total}`} />
        <Stat label="Verified items" value={`${verified}%`} hint="Traceable to the patient's words" />
        <Stat label="Corrections" value={metrics.corrections} hint="Doctor amendments" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="hf-card p-6">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Interview status</h2>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              ["Invited, not opened", metrics.invited],
              ["In progress", metrics.inProgress],
              ["Completed", metrics.completed],
              ["Escalated (red flag)", metrics.escalated],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between gap-4">
                <dt className="text-stone-600 dark:text-stone-400">{label}</dt>
                <dd className="font-medium text-stone-900 dark:text-stone-100">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="hf-card p-6">
          <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Report quality</h2>
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-stone-600 dark:text-stone-400">Items traceable to an utterance</span>
              <span className="font-medium text-stone-900 dark:text-stone-100">{verified}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700">
              <div className="h-full rounded-full bg-teal-700" style={{ width: `${verified}%` }} />
            </div>
          </div>
          <p className="mt-4 text-sm text-stone-600 dark:text-stone-400">
            {metrics.unverifiedItems} item{metrics.unverifiedItems === 1 ? "" : "s"} could not be
            traced to the patient&apos;s words. They are shown as unverified, never as fact.
          </p>
        </section>
      </div>
    </div>
  );
}
