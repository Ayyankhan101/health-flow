import { translator, type CopyKey } from "@/i18n/app";
import { draftBlocks } from "@/lib/draft-blocks";
import type { RecordIntake as Entry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import DraftBlocks from "./DraftBlocks";
import Link from "./Link";

const SHOWN_CHARS = 280;

/** The parts of the summary stand one step below the title of the answers. */
const BELOW = { h3: "h4", h4: "h5", h5: "h6" } as const;

const STATUS: Record<Entry["status"], { key: CopyKey; tag: string }> = {
  in_progress: { key: "answersNotFinished", tag: "tag pending" },
  ready: { key: "answersNotSent", tag: "tag pending" },
  submitted: { key: "answersSaved", tag: "tag pending" },
  discarded: { key: "answersReplaced", tag: "tag off" },
};

/** One time the patient told us their problem, kept whatever became of it. */
export default function RecordIntake({
  entry,
  locale,
  readOnly = false,
  heading: Heading = "h3",
  onRemoved,
}: {
  entry: Entry;
  locale: Locale;
  heading?: "h3" | "h4" | "h5";
  /** All the words, and no buttons that open, continue or remove it. */
  readOnly?: boolean;
  onRemoved?: (submissionId: string) => void;
}) {
  const t = translator(locale);
  // Saved answers count as sent once any appointment has held them, but not while the
  // one holding them now waits for payment: its doctor cannot open them yet.
  const sent = entry.status === "submitted" && entry.sent && !entry.awaitsPayment;
  const status = sent
    ? { key: "answersSent" as const, tag: "tag" }
    : STATUS[entry.status];
  // The summary below the title has all the words, so they are not said twice.
  const summary = entry.status === "in_progress" ? null : entry.report;
  const complaint = summary && draftBlocks(summary, locale).complaint;
  const said = complaint ? "" : (entry.report?.originalWords[0] ?? entry.words ?? "");
  const told = formatInClinicTime(
    (entry.submittedAt ?? entry.startedAt).toISOString(),
    locale,
  );
  // Until it is saved it is picked up on the intake page; the rest open as a report.
  const unsaved = entry.status === "in_progress" || entry.status === "ready";
  const href = unsaved
    ? "/intake"
    : entry.report
      ? `/report/${entry.submissionId}`
      : null;

  return (
    <article className="answers-row">
      <div className="spread">
        <div>
          <Heading>
            {complaint ? <bdi>{complaint.text}</bdi> : t("recordsAnswers")}
          </Heading>
          <p className="muted">
            {complaint && `${t("recordsAnswers")} · `}
            {told}
          </p>
        </div>
        <span className="row tags">
          {complaint && !complaint.confirmed && (
            <span className="tag pending">{t("notSure")}</span>
          )}
          <span className={status.tag}>{t(status.key)}</span>
          {/* A doctor can only have checked it, or be about to, while an appointment holds it. */}
          {sent && (entry.live || entry.reviewed) && (
            <span className={entry.reviewed ? "tag" : "tag pending"}>
              {entry.reviewed ? t("reviewed") : t("notReviewed")}
            </span>
          )}
        </span>
      </div>
      {said && (
        <p className="quote" dir="auto">
          {!readOnly && said.length > SHOWN_CHARS
            ? `${said.slice(0, SHOWN_CHARS).trimEnd()}…`
            : said}
        </p>
      )}
      {summary && (
        <details className="told">
          <summary>{t("summaryTitle")}</summary>
          <DraftBlocks heading={BELOW[Heading]} content={summary} locale={locale} />
        </details>
      )}
      {!readOnly && (
        <div className="tools noprint">
          {href && (
            <Link className="btn outline" href={href}>
              {t(unsaved ? "continueAnswers" : "openAnswers")}
            </Link>
          )}
          {!entry.sent && (
            <ActionButton
              url={`/api/intake/${entry.submissionId}`}
              method="DELETE"
              ask={t("removeDraftAsk")}
              className="btn danger"
              locale={locale}
              onDone={onRemoved && (() => onRemoved(entry.submissionId))}
            >
              {t("removeDraft")}
            </ActionButton>
          )}
        </div>
      )}
    </article>
  );
}
