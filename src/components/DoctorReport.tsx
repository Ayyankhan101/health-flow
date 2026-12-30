import type { English } from "@/lib/english";
import type { ReportContent } from "@/lib/server/reports";
import { RED_FLAG_RULES, REPORT_DISCLAIMER } from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import DraftBlocks from "./DraftBlocks";
import ReportForm from "./ReportForm";
import ReportLines from "./ReportLines";
import TranslateButton from "./TranslateButton";

/** The patient's summary as their doctor reads it, reviews it and corrects a line. */
export default function DoctorReport({
  appointmentId,
  report,
}: {
  appointmentId: string;
  report: {
    content: ReportContent;
    original: ReportContent;
    english: English;
    canTranslate: boolean;
    reviewed: boolean;
    version: number;
  };
}) {
  const { content, original, english, reviewed, version } = report;
  const rule = RED_FLAG_RULES.find((entry) => entry.id === content.redFlag?.ruleId);
  const reviewUrl = `/api/appointments/${appointmentId}/review`;

  return (
    <>
      <span className={reviewed ? "tag" : "tag pending"}>
        {reviewed ? "Reviewed by doctor" : "Not yet reviewed by doctor"}
      </span>
      {rule && (
        <p className="error" role="alert">
          Warning flag ({rule.severity}): {rule.id.replaceAll(/[._-]/g, " ")}
        </p>
      )}
      <DraftBlocks
        content={content}
        locale="en"
        viewer="doctor"
        english={english}
        translate={
          report.canTranslate && <TranslateButton appointmentId={appointmentId} />
        }
        action={({ slot }) => {
          const made = content.items.find((item) => item.slot === slot)?.correction;
          if (!made) return null;
          return (
            <span className="small muted">
              {`Corrected from “${made.from ?? "nothing"}”. Reason: ${made.reason}`}
            </span>
          );
        }}
      />
      {!reviewed && (
        <div className="tools">
          <ActionButton url={reviewUrl} body={{ edits: {}, reasons: {}, version }}>
            Mark as reviewed
          </ActionButton>
        </div>
      )}
      <details>
        <summary>Correct a line</summary>
        <ReportForm
          content={content}
          saveUrl={reviewUrl}
          saveLabel={reviewed ? "Save changes" : "Save and mark as reviewed"}
          version={version}
        />
      </details>
      <details>
        <summary>First AI draft</summary>
        <ReportLines content={original} locale="en" />
      </details>
      <p className="quiet">{REPORT_DISCLAIMER.en}</p>
    </>
  );
}
