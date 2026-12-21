import { translator } from "@/i18n/app";
import { draftBlocks } from "@/lib/draft-blocks";
import type { ReportContent } from "@/lib/server/reports";
import type { Locale } from "@/packages/clinical-protocol";

/**
 * The AI draft as three blocks: the patient's own words, the key points picked out
 * of them, and those points in detail. The same view is used for the patient (in
 * their language) and for the doctor (in English).
 */
export default function DraftBlocks({
  content,
  locale,
  viewer = "patient",
}: {
  content: ReportContent;
  locale: Locale;
  viewer?: "patient" | "doctor";
}) {
  const t = translator(locale);
  // A doctor reads about the patient, so the titles speak of "the patient".
  const doctor = viewer === "doctor";
  const blocks = draftBlocks(content, locale);
  return (
    <div className="stack">
      <section className="panel stack">
        <h3>{doctor ? "1. The patient's own words" : t("blockWordsTitle")}</h3>
        <p className="muted small">
          {doctor ? "Exactly as the patient wrote or said them." : t("blockWordsHint")}
        </p>
        {blocks.words.map((text, index) => (
          <blockquote key={index} dir="auto">
            {text}
          </blockquote>
        ))}
      </section>

      <section className="panel stack">
        <h3>{doctor ? "2. The key points" : t("blockPointsTitle")}</h3>
        <p className="muted small">
          {doctor ? "Only what the patient reported." : t("blockPointsHint")}
        </p>
        <ul>
          {blocks.keyPoints.map((point) => (
            <li key={point.slot}>
              <strong>{point.label}:</strong> <span dir="auto">{point.value}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel stack">
        <h3>{doctor ? "3. Those points in detail" : t("blockDetailTitle")}</h3>
        <p className="muted small">
          {doctor
            ? "Each point with the full sentence it came from, in the patient's own words. Nothing here is a diagnosis."
            : t("blockDetailHint")}
        </p>
        {blocks.details.map((section) => (
          <div key={section.section} className="stack">
            <h4>{section.heading}</h4>
            <dl className="stack">
              {section.points.map((point) => (
                <div key={point.slot} className="line-item">
                  {point.label !== section.heading && <dt>{point.label}</dt>}
                  <dd dir="auto">{point.value}</dd>
                  {(point.context ?? point.quote) && (
                    <dd className="muted small" dir="auto">
                      “{point.context ?? point.quote}”
                    </dd>
                  )}
                  {!point.confirmed && <span className="tag pending">{t("notSure")}</span>}
                </div>
              ))}
            </dl>
          </div>
        ))}
        {blocks.missing.length > 0 && (
          <p className="muted small">
            {t("notMentioned")}: {blocks.missing.map((item) => item.label).join(", ")}
          </p>
        )}
      </section>
    </div>
  );
}
