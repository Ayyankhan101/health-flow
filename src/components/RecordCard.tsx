import { recordLabel, specialtyLabel, translator, type Audience } from "@/i18n/app";
import type { English } from "@/lib/english";
import type { RecordEntry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import DraftBlocks from "./DraftBlocks";
import TranslateButton from "./TranslateButton";

/**
 * One completed visit: reviewed report, notes and prescription. A doctor reads it
 * with the clinical wording (`audience="doctor"`), a patient with plain words.
 */
export default function RecordCard({
  entry,
  locale,
  audience = "patient",
  canTranslate = false,
}: {
  /** With the English when a doctor reads it; a patient has their own words. */
  entry: RecordEntry & { english?: English };
  locale: Locale;
  audience?: Audience;
  /** Whether a doctor can ask for the English that is missing. */
  canTranslate?: boolean;
}) {
  const t = translator(locale);
  const label = (key: Parameters<typeof recordLabel>[2]) =>
    recordLabel(audience, locale, key);
  return (
    <article className="panel stack">
      <div>
        <h2>{entry.doctorName}</h2>
        <p className="muted">
          {specialtyLabel(entry.specialty, locale)} ·{" "}
          {formatInClinicTime(entry.startsAt.toISOString(), locale)}
        </p>
      </div>
      {entry.note && (
        <dl className="stack">
          <div>
            <dt>{t("doctorNotes")}</dt>
            <dd dir="auto">{entry.note.notes}</dd>
          </div>
          {entry.note.assessment && (
            <div>
              <dt>{label("assessment")}</dt>
              <dd dir="auto">{entry.note.assessment}</dd>
            </div>
          )}
          {entry.note.followUp && (
            <div>
              <dt>{label("followUp")}</dt>
              <dd dir="auto">{entry.note.followUp}</dd>
            </div>
          )}
        </dl>
      )}
      {entry.prescription && entry.prescription.items.length === 0 && (
        <div className="stack">
          <h3>{t("prescription")}</h3>
          <p className="muted">
            {t("prescriptionWithdrawn").replace(
              "{date}",
              formatInClinicTime(entry.prescription.issuedAt.toISOString(), locale),
            )}
          </p>
        </div>
      )}
      {entry.prescription && entry.prescription.items.length > 0 && (
        <div className="stack">
          <h3>{t("prescription")}</h3>
          <p className="small">
            {t("doctor")}: {entry.doctorName} · {label("registrationNumber")}:{" "}
            {entry.registrationNumber}
            <br />
            {t("patient")}: {entry.patientName} · {t("date")}:{" "}
            {formatInClinicTime(entry.prescription.issuedAt.toISOString(), locale)}
          </p>
          <div className="scroll">
            <table className="rx">
              <thead>
                <tr>
                  <th>{t("medicine")}</th>
                  <th>{t("dose")}</th>
                  <th>{label("frequency")}</th>
                  <th>{label("duration")}</th>
                  <th>{t("instructions")}</th>
                </tr>
              </thead>
              <tbody>
                {entry.prescription.items.map((item, index) => (
                  <tr key={index}>
                    {(
                      [
                        [t("medicine"), item.medicine],
                        [t("dose"), item.dose],
                        [label("frequency"), item.frequency],
                        [label("duration"), item.duration],
                        [t("instructions"), item.instructions],
                      ] as const
                    ).map(([name, value]) => (
                      <td key={name} data-label={name}>
                        {value && <span dir="auto">{value}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {entry.report && (
        <details>
          <summary>{label("reportTitle")}</summary>
          <DraftBlocks
            content={entry.report}
            locale={locale}
            viewer={audience}
            english={entry.english}
            translate={
              canTranslate && (
                <span className="noprint">
                  <TranslateButton appointmentId={entry.appointmentId} />
                </span>
              )
            }
          />
        </details>
      )}
    </article>
  );
}
