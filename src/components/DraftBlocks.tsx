import type { ReactNode } from "react";
import { translator } from "@/i18n/app";
import { draftBlocks, type InEnglish } from "@/lib/draft-blocks";
import type { English } from "@/lib/english";
import type { ReportContent } from "@/lib/server/reports";
import type { Locale, SlotKey } from "@/packages/clinical-protocol";

/** For a doctor: that a computer made the English, or that there is none yet. */
export function EnglishNote({ made }: { made: InEnglish | null }) {
  if (!made) return null;
  if (made.text === null) return <span className="tag pending">Not in English yet</span>;
  return (
    <>
      <span className="tag off">Translated by computer</span>
      {made.adds.length > 0 && (
        <span className="warn">
          {`The translation names ${made.adds.join(", ")}. The patient's words may not.`}
        </span>
      )}
    </>
  );
}

/**
 * The summary of what the patient told us: the main complaint, the questions and
 * answers, then their own words with the parts used marked. The same view is used
 * for the patient (in their language) and for the doctor (in English).
 */
export default function DraftBlocks({
  content,
  locale,
  viewer = "patient",
  english,
  translate,
  unfinished = false,
  action,
  heading: Heading = "h3",
}: {
  content: ReportContent;
  locale: Locale;
  viewer?: "patient" | "doctor";
  /** For a doctor: the English of what the patient wrote in another language. */
  english?: English;
  /** For a doctor: the button that asks for the English that is missing. */
  translate?: ReactNode;
  /** Questions are still being asked, so nothing counts as "not mentioned" yet. */
  unfinished?: boolean;
  /** What can be done with a line, shown beside it. Without it the view only reads. */
  action?: (line: { slot: SlotKey; label: string }, missing: boolean) => ReactNode;
  /** One step below the title the summary stands under. */
  heading?: "h3" | "h4" | "h5" | "h6";
}) {
  const t = translator(locale);
  // A doctor reads about the patient, so the titles speak of "the patient".
  const doctor = viewer === "doctor";
  const blocks = draftBlocks(content, locale, viewer, english);
  const { complaint, answers, missing, notAsked, words, wordsInEnglish } = blocks;
  const notSure = <span className="tag pending">{t("notSure")}</span>;
  const missed = unfinished ? [] : missing;
  const complaintAction = complaint && action?.(complaint, false);
  return (
    <div className="summary">
      {complaint && (
        <section className="stack complaint">
          <Heading>{complaint.label}</Heading>
          <p dir="auto">
            <mark>{complaint.text}</mark>
          </p>
          {complaint.words && (
            <p className="muted small" dir="auto">
              “{complaint.words}”
            </p>
          )}
          <EnglishNote made={complaint.english} />
          {!complaint.confirmed && notSure}
          {complaintAction && <div>{complaintAction}</div>}
        </section>
      )}

      {(answers.length > 0 || missed.length > 0 || notAsked.length > 0) && (
        <section className="stack">
          <Heading>{doctor ? "Questions and answers" : t("blockAnswersTitle")}</Heading>
          <p className="muted small">
            {doctor
              ? "Only what the patient reported. Nothing here is a diagnosis."
              : t("blockAnswersHint")}
          </p>
          <dl>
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
                  {line.english && (
                    <dd>
                      <EnglishNote made={line.english} />
                    </dd>
                  )}
                  {!line.confirmed && <dd>{notSure}</dd>}
                  {beside && <dd className="beside">{beside}</dd>}
                </div>
              );
            })}
          </dl>
          {missed.length > 0 && (
            <div className="gaps small">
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
            <div className="gaps small">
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

      <section className="stack">
        <Heading>{doctor ? "The patient's own words" : t("blockWordsTitle")}</Heading>
        <p className="muted small">
          {doctor
            ? `Exactly as the patient wrote or said them. The marked parts are used above.${
                wordsInEnglish.some((made) => made?.text)
                  ? " Their English stands first; a computer made it, so it can be wrong."
                  : ""
              }`
            : t("blockWordsHint")}
        </p>
        {doctor && blocks.untranslated && translate && <div>{translate}</div>}
        {words.map((parts, index) => (
          <div key={index} className="spoken">
            {wordsInEnglish[index]?.text && <p>{wordsInEnglish[index].text}</p>}
            <EnglishNote made={wordsInEnglish[index] ?? null} />
            <blockquote dir="auto">
              {parts.map((part, place) =>
                part.used ? <mark key={place}>{part.text}</mark> : part.text,
              )}
            </blockquote>
          </div>
        ))}
      </section>
    </div>
  );
}
