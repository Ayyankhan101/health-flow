import PatientInterview from "@/components/PatientInterview";
import { getInterviewView } from "@/lib/server/interviews";
import { getCurrentPatient } from "@/lib/server/patient-auth";
import { interpolate, patientCopy } from "@/i18n/patient";
import { isRtl } from "@/packages/clinical-protocol";
import type { InterviewViewData } from "@/lib/interview-types";

export const dynamic = "force-dynamic";

function ProblemScreen({ reason }: { reason: "invalid" | "expired" | "completed" }) {
  const copy = patientCopy("en");
  const title =
    reason === "expired" ? copy.expiredTitle : reason === "completed" ? copy.closedTitle : copy.invalidTitle;
  const body =
    reason === "expired" ? copy.expiredBody : reason === "completed" ? copy.closedBody : copy.invalidBody;

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6">
      <div className="hf-card p-8">
        <span aria-hidden className="text-2xl">
          {reason === "expired" ? "⌛" : reason === "completed" ? "✓" : "!"}
        </span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">{title}</h1>
        <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">{body}</p>
        <p className="mt-6 text-xs text-stone-400">{copy.footer}</p>
      </div>
    </div>
  );
}

/**
 * What the patient sees when they reopen a link whose interview is already
 * over — completed, escalated or stopped. Before, this was the same dead
 * closed screen for all three; now it states what actually happened: the
 * report was delivered (to whom), or the interview was stopped, with the
 * emergency numbers repeated when a red flag fired.
 */
function StatusScreen({
  view,
  dashboardPath,
}: {
  view: InterviewViewData;
  dashboardPath?: string;
}) {
  const copy = patientCopy(view.locale);
  const stopped = view.status === "abandoned";

  const title = stopped ? copy.closedTitle : copy.deliveredTitle;
  const body = stopped
    ? copy.closedBody
    : interpolate(view.escalation ? copy.escalatedBody : copy.deliveredBody, {
        doctor: view.doctorName,
        clinic: view.clinicName,
      });

  return (
    <div lang={copy.htmlLang} dir={isRtl(view.locale) ? "rtl" : "ltr"} className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between gap-4 px-5 pt-6 sm:px-8">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className="grid size-9 place-items-center rounded-2xl bg-teal-800 text-base font-semibold text-white"
          >
            H
          </span>
          <span className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-100">Healthflow</span>
        </span>
        <span className="rounded-full border border-stone-200 dark:border-stone-700 bg-white/80 dark:bg-stone-800/80 px-3 py-1 text-xs text-stone-500 dark:text-stone-400">
          {view.clinicName}
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-8 sm:px-8">
        <section className="hf-card p-6 sm:p-8">
          <div className="grid size-12 place-items-center rounded-2xl bg-teal-50 dark:bg-teal-950 text-2xl text-teal-800 dark:text-teal-300" aria-hidden>
            {view.escalation ? "!" : "✓"}
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">{title}</h1>
          <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">{body}</p>

          {view.escalation?.numbers ? (
            <div className="mt-5 rounded-2xl bg-red-50 dark:bg-red-950 p-5">
              <p className="text-sm font-medium text-red-800 dark:text-red-400">{copy.emergencyCall}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-red-900 dark:text-red-300">
                {view.escalation.numbers}
              </p>
            </div>
          ) : null}

          <p className="mt-6 text-sm text-stone-500 dark:text-stone-400">{copy.privacyNote}</p>

          {dashboardPath ? (
            <p className="mt-6 text-center">
              <a
                href={dashboardPath}
                className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
              >
                {copy.backToDashboard}
              </a>
            </p>
          ) : null}
        </section>

        <footer className="mt-auto pt-8 pb-2 text-center text-xs text-stone-400">
          <p>{copy.footer}</p>
        </footer>
      </main>
    </div>
  );
}

export default async function InterviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const view = await getInterviewView(token);
  // The interview is reached through its invitation either way; a signed-in
  // patient gets a way back to the dashboard, an invited stranger does not
  // (their way back is the clinic that sent the link).
  const patient = await getCurrentPatient();
  const dashboardPath = patient ? "/patient" : undefined;

  if (!view.ok) {
    return <ProblemScreen reason={view.reason} />;
  }

  if (view.completed || view.status === "escalated" || view.status === "abandoned") {
    return <StatusScreen view={view} dashboardPath={dashboardPath} />;
  }

  return <PatientInterview token={token} view={view} dashboardPath={dashboardPath} />;
}
