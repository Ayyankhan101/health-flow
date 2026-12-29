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
}: {
  /** With the English when a doctor reads it; a patient has their own words. */
  entry: RecordEntry & { english?: English };
  locale: Locale;
  audience?: Audience;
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
      {entry.prescription && (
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
            <table>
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
                    <td dir="auto">{item.medicine}</td>
                    <td dir="auto">{item.dose}</td>
                    <td dir="auto">{item.frequency}</td>
                    <td dir="auto">{item.duration}</td>
                    <td dir="auto">{item.instructions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {entry.report && (
        <details>
          <summary>{t("reportTitle")}</summary>
          <DraftBlocks
            content={entry.report}
            locale={locale}
            viewer={audience}
            english={entry.english}
            translate={<TranslateButton appointmentId={entry.appointmentId} />}
          />
        </details>
      )}
    </article>
  );
}
