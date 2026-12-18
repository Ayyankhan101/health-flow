import { redirect } from "next/navigation";
import ReportForm from "@/components/ReportForm";
import ReportLines from "@/components/ReportLines";
import { translator } from "@/i18n/app";
import { AppError } from "@/lib/server/errors";
import { getLocale } from "@/lib/server/locale";
import { orNotFound } from "@/lib/server/page";
import { patientReport } from "@/lib/server/reports";
import { requirePage } from "@/lib/server/session";
import {
  EMERGENCY_COPY,
  REPORT_DISCLAIMER,
  URGENT_COPY,
} from "@/packages/clinical-protocol";

export const dynamic = "force-dynamic";

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("patient");
  const { id } = await params;
  const locale = await getLocale();
  const t = translator(locale);
  const report = await orNotFound(
    patientReport(user.id, id).catch((error: unknown) => {
      if (error instanceof AppError && error.code === "not_ready") redirect("/intake");
      throw error;
    }),
  );
  const { content } = report;

  return (
    <div className="wrap page medium">
      <h1>{t("reportTitle")}</h1>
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
      <div className="panel stack">
        {report.status === "discarded" ? (
          <ReportLines content={content} locale={locale} />
        ) : (
          <ReportForm
            content={content}
            locale={locale}
            saveUrl={`/api/reports/${report.submissionId}`}
            saveLabel={
              report.status === "submitted" ? t("saveChanges") : t("submitReport")
            }
            savedLabel={t("submitted")}
            next={{ href: "/doctors", label: t("findDoctorWithReport") }}
          />
        )}
        <details>
          <summary>{t("whatYouSaid")}</summary>
          {content.originalWords.map((words, index) => (
            <p key={index} dir="auto">
              {words}
            </p>
          ))}
        </details>
        <p className="quiet">{REPORT_DISCLAIMER[locale]}</p>
      </div>
    </div>
  );
}
