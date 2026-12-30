import { redirect } from "next/navigation";
import PatientReport from "@/components/PatientReport";
import RedFlagNotice from "@/components/RedFlagNotice";
import { errorText, translator } from "@/i18n/app";
import { patientAppointments } from "@/lib/server/appointments";
import { activeConsent } from "@/lib/server/consent";
import { getLocale } from "@/lib/server/locale";
import { orNotFound, queryUuid } from "@/lib/server/page";
import { ownSubmission, patientReport, reportHolder } from "@/lib/server/reports";
import { requirePage } from "@/lib/server/session";
import { bookedAppointment, visitForAnswers, whyClosed } from "@/lib/visit-for-answers";
import { REPORT_DISCLAIMER } from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

/** Why a visit does not take a summary. Any other failure can be tried again. */
const REFUSALS = [
  "not_confirmed",
  "appointment_has_report",
  "too_late_to_add_report",
  "report_already_attached",
];

export default async function Report({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    appointment?: string | string[];
    refused?: string | string[];
  }>;
}) {
  const { id } = await params;
  const user = await requirePage("patient", `/report/${id}`);
  const { appointment, refused } = await searchParams;
  // Used only as a well-formed id; the server decides whether it still takes answers.
  const requested = queryUuid(appointment);
  // Not saved yet: the intake page has the questions and the summary to approve.
  const { status } = await orNotFound(ownSubmission(user.id, id));
  if (status === "in_progress" || status === "ready") {
    redirect(requested ? `/intake?appointment=${requested}` : "/intake");
  }
  const locale = await getLocale();
  const t = translator(locale);
  const report = await orNotFound(patientReport(user.id, id));
  const { content } = report;
  const [consent, holder, visits] = await Promise.all([
    activeConsent(user.id),
    reportHolder(user.id, report.submissionId),
    requested || (appointment === undefined && status === "submitted")
      ? patientAppointments(user.id)
      : [],
  ]);
  const asked = visits.find((visit) => visit.id === requested);
  const closed = requested && !asked?.canAddReport ? whyClosed(asked) : null;
  const readOnly = holder.reviewed || status === "discarded";
  const target = requested
    ? !closed && asked
    : visitForAnswers(visits, content.templateId);
  // One doctor at a time: a summary a visit holds already is only updated there.
  const free = !holder.doctorName;
  const refusal =
    free && closed
      ? closed
      : refused && (free || refused === "report_already_attached")
        ? (REFUSALS.find((code) => code === refused) ?? "server_error")
        : null;

  return (
    <div className="wrap page medium stack">
      <h1>{t("summaryTitle")}</h1>
      {!readOnly && <p className="muted">{t("reportLead")}</p>}
      <RedFlagNotice redFlag={content.redFlag} locale={locale} />
      {refusal && (
        <p className="warn" role="alert">
          {errorText(locale, refusal)}
        </p>
      )}
      <PatientReport
        submissionId={report.submissionId}
        status={status}
        version={report.version}
        content={content}
        holder={holder}
        sendTo={free && target ? bookedAppointment(target, !requested, locale) : null}
        consented={Boolean(consent)}
        locale={locale}
      />
      <p className="quiet">{REPORT_DISCLAIMER[locale]}</p>
    </div>
  );
}
