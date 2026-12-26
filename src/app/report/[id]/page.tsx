import { redirect } from "next/navigation";
import DraftBlocks from "@/components/DraftBlocks";
import ReportForm from "@/components/ReportForm";
import ReportLines from "@/components/ReportLines";
import { translator } from "@/i18n/app";
import { activeConsent } from "@/lib/server/consent";
import { AppError } from "@/lib/server/errors";
import { getLocale } from "@/lib/server/locale";
import { orNotFound, queryUuid } from "@/lib/server/page";
import { patientReport } from "@/lib/server/reports";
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
  // Passed on only as a well-formed id; the server decides whether it still takes answers.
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
  const consent = await activeConsent(user.id);

  return (
    <div className="wrap page medium">
      <h1>{t("summaryTitle")}</h1>
      <p className="muted">{t("reportLead")}</p>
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
      <DraftBlocks content={content} locale={locale} />
      <div className="panel stack">
        <h3>{t("checkAndCorrect")}</h3>
        {report.status === "discarded" ? (
          <ReportLines content={content} locale={locale} />
        ) : (
          <ReportForm
            content={content}
            locale={locale}
            saveUrl={`/api/reports/${report.submissionId}`}
            saveLabel={
              appointmentId
                ? t("submitReport")
                : report.status === "submitted"
                  ? t("saveChanges")
                  : t("saveAnswers")
            }
            savedLabel={t("submitted")}
            askConsent={!consent}
            next={{ href: "/doctors", label: t("findDoctorWithReport") }}
            sendTo={
              appointmentId
                ? { appointmentId, submissionId: report.submissionId }
                : undefined
            }
          />
        )}
        <p className="quiet">{REPORT_DISCLAIMER[locale]}</p>
      </div>
    </div>
  );
}
