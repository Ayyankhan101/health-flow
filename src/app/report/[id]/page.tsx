import { redirect } from "next/navigation";
import PatientReport from "@/components/PatientReport";
import { errorText, translator } from "@/i18n/app";
import { appointmentForReport } from "@/lib/server/appointments";
import { activeConsent } from "@/lib/server/consent";
import { AppError } from "@/lib/server/errors";
import { getLocale } from "@/lib/server/locale";
import { orNotFound, queryUuid } from "@/lib/server/page";
import { patientReport, reportHolder } from "@/lib/server/reports";
import { requirePage } from "@/lib/server/session";
import {
  EMERGENCY_COPY,
  REPORT_DISCLAIMER,
  URGENT_COPY,
} from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function Report({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ appointment?: string | string[] }>;
}) {
  const user = await requirePage("patient");
  const { id } = await params;
  // Used only as a well-formed id; the server decides whether it still takes answers.
  const appointmentId = queryUuid((await searchParams).appointment);
  const locale = await getLocale();
  const t = translator(locale);
  const report = await orNotFound(
    patientReport(user.id, id).catch((error: unknown) => {
      if (error instanceof AppError && error.code === "not_ready") {
        redirect(
          appointmentId
            ? `/intake?appointment=${encodeURIComponent(appointmentId)}`
            : "/intake",
        );
      }
      throw error;
    }),
  );
  const { content } = report;
  const [consent, holder, visit] = await Promise.all([
    activeConsent(user.id),
    reportHolder(user.id, report.submissionId),
    appointmentId ? appointmentForReport(user.id, appointmentId) : null,
  ]);
  // One doctor at a time: a summary a visit holds already is only updated there.
  const waiting = holder.doctorName ? null : visit;
  const readOnly = holder.reviewed || report.status === "discarded";

  return (
    <div className="wrap page medium stack">
      <h1>{t("summaryTitle")}</h1>
      {!readOnly && <p className="muted">{t("reportLead")}</p>}
      {content.redFlag && (
        <p
          className={content.redFlag.severity === "emergency" ? "error" : "warn"}
          role="alert"
        >
          {content.redFlag.severity === "emergency"
            ? `${EMERGENCY_COPY[locale].body} ${EMERGENCY_COPY[locale].numbers}`
            : URGENT_COPY[locale].body}
        </p>
      )}
      {waiting && !waiting.open && (
        <p className="warn">{errorText(locale, "too_late_to_add_report")}</p>
      )}
      <PatientReport
        submissionId={report.submissionId}
        status={report.status}
        version={report.version}
        content={content}
        holder={holder}
        sendTo={
          waiting?.open
            ? { appointmentId: waiting.id, doctorName: waiting.doctorName }
            : null
        }
        consented={Boolean(consent)}
        locale={locale}
      />
      <p className="quiet">{REPORT_DISCLAIMER[locale]}</p>
    </div>
  );
}
