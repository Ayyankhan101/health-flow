import { specialtyLabel, translator } from "@/i18n/app";
import type { RecordEntry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import ReportLines from "./ReportLines";

/** One completed visit: reviewed report, notes and prescription. */
export default function RecordCard({
  entry,
  locale,
}: {
  entry: RecordEntry;
  locale: Locale;
}) {
  const t = translator(locale);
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
              <dt>{t("assessment")}</dt>
              <dd dir="auto">{entry.note.assessment}</dd>
            </div>
          )}
          {entry.note.followUp && (
            <div>
              <dt>{t("followUp")}</dt>
              <dd dir="auto">{entry.note.followUp}</dd>
            </div>
          )}
        </dl>
      )}
      {entry.prescription && (
        <div className="stack">
          <h3>{t("prescription")}</h3>
          <p className="small">
            {t("doctor")}: {entry.doctorName} · {t("registrationNumber")}:{" "}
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
                  <th>{t("frequency")}</th>
                  <th>{t("duration")}</th>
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
          <ReportLines content={entry.report} locale={locale} />
        </details>
      )}
    </article>
  );
}
