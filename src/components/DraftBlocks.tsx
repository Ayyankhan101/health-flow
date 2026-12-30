import type { ReactNode } from "react";
import { translator } from "@/i18n/app";
import { draftBlocks } from "@/lib/draft-blocks";
import type { ReportContent } from "@/lib/server/reports";
import type { Locale, SlotKey } from "@/packages/clinical-protocol";

/**
 * The summary of what the patient told us: the main complaint, the questions and
 * answers, then their own words with the parts used marked. The same view is used
 * for the patient (in their language) and for the doctor (in English).
 */
export default function DraftBlocks({
  content,
  locale,
  viewer = "patient",
  unfinished = false,
  action,
}: {
  content: ReportContent;
  locale: Locale;
  viewer?: "patient" | "doctor";
  /** Questions are still being asked, so nothing counts as "not mentioned" yet. */
  unfinished?: boolean;
  /** What can be done with a line, shown beside it. Without it the view only reads. */
  action?: (line: { slot: SlotKey; label: string }, missing: boolean) => ReactNode;
}) {
  const t = translator(locale);
  // A doctor reads about the patient, so the titles speak of "the patient".
  const doctor = viewer === "doctor";
  const { complaint, answers, missing, notAsked, words } = draftBlocks(
    content,
    locale,
    viewer,
  );
  const notSure = <span className="tag pending">{t("notSure")}</span>;
  const missed = unfinished ? [] : missing;
  const complaintAction = complaint && action?.(complaint, false);
  return (
    <div className="stack summary">
      {complaint && (
        <section className="panel stack complaint">
          <h3>{complaint.label}</h3>
          <p dir="auto">
            <mark>{complaint.text}</mark>
          </p>
          {complaint.words && (
            <p className="muted small" dir="auto">
              “{complaint.words}”
            </p>
          )}
          {!complaint.confirmed && notSure}
          {complaintAction && <div>{complaintAction}</div>}
        </section>
      )}

      {(answers.length > 0 || missed.length > 0 || notAsked.length > 0) && (
        <section className="panel stack">
          <h3>{doctor ? "Questions and answers" : t("blockAnswersTitle")}</h3>
          <p className="muted small">
            {doctor
              ? "Only what the patient reported. Nothing here is a diagnosis."
              : t("blockAnswersHint")}
          </p>
          <dl className="stack">
            {answers.map((line) => {
              const beside = action?.(line, false);
              return (
                <div key={line.slot} className="line-item">
                  <dt>{line.label}</dt>
                  <dd dir="auto">{line.text}</dd>
                  {line.words && (
                    <dd className="muted small" dir="auto">
                      “{line.words}”
                    </dd>
                  )}
                  {!line.confirmed && notSure}
                  {beside && <dd>{beside}</dd>}
                </div>
              );
            })}
          </dl>
          {missed.length > 0 && (
            <div className="muted small">
              {t("notMentioned")}:
              <ul>
                {missed.map((item) => (
                  <li key={item.slot}>
                    {item.label} {action?.(item, true)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {notAsked.length > 0 && (
            <div className="small">
              Not asked. This does not mean “none”:
              <ul>
                {notAsked.map((item) => (
                  <li key={item.slot}>{item.label}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      <section className="panel stack">
        <h3>{doctor ? "The patient's own words" : t("blockWordsTitle")}</h3>
        <p className="muted small">
          {doctor
            ? "Exactly as the patient wrote or said them. The marked parts are used above."
            : t("blockWordsHint")}
        </p>
        {words.map((parts, index) => (
          <blockquote key={index} dir="auto">
            {parts.map((part, place) =>
              part.used ? <mark key={place}>{part.text}</mark> : part.text,
            )}
          </blockquote>
        ))}
      </section>
    </div>
  );
}
