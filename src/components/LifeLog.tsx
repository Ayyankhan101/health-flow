import { specialtyLabel, translator } from "@/i18n/app";
import type { LogEntry, VisitEntry } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import DraftBlocks from "./DraftBlocks";

function Visit({
  entry,
  locale,
  viewer,
}: {
  entry: VisitEntry;
  locale: Locale;
  viewer: "patient" | "doctor";
}) {
  const t = translator(locale);
  return (
    <article className="panel stack">
      <div>
        <h2>{entry.doctorName}</h2>
        <p className="muted">
          {specialtyLabel(entry.specialty, locale)} ·{" "}
          {formatInClinicTime(entry.startsAt.toISOString(), locale)}{" "}
          {entry.status === "cancelled" || entry.status === "missed" ? (
            <span className="tag off">
              {t(entry.status === "cancelled" ? "statusCancelled" : "statusMissed")}
            </span>
          ) : (
            <span className={entry.paid ? "tag" : "tag pending"}>
              {entry.paid ? t("paid") : t("unpaid")}
            </span>
          )}
        </p>
      </div>
      {entry.note ? (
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
      ) : (
        <p className="muted small">{t("logNoNote")}</p>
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
      <details>
        <summary>{t("logSymptoms")}</summary>
        {entry.report ? (
          <DraftBlocks content={entry.report} locale={locale} viewer={viewer} />
        ) : (
          <p className="muted small">{t("logNoReport")}</p>
        )}
      </details>
    </article>
  );
}

/** The lifelong log, newest first: visits, symptom reports and the day it began. */
export default function LifeLog({
  entries,
  locale,
  viewer = "patient",
}: {
  entries: LogEntry[];
  locale: Locale;
  viewer?: "patient" | "doctor";
}) {
  const t = translator(locale);
  return (
    <div className="stack">
      {entries.map((entry) => {
        if (entry.kind === "visit") {
          return <Visit key={entry.appointmentId} entry={entry} locale={locale} viewer={viewer} />;
        }
        if (entry.kind === "symptoms") {
          return (
            <article key={entry.submissionId} className="panel stack">
              <h2>{t("logSymptoms")}</h2>
              <p className="muted">{formatInClinicTime(entry.at.toISOString(), locale)}</p>
              <DraftBlocks content={entry.report} locale={locale} viewer={viewer} />
            </article>
          );
        }
        return (
          <article key="account" className="panel">
            <p className="muted">{formatInClinicTime(entry.at.toISOString(), locale)}</p>
            <p>{t("logAccountCreated")}</p>
          </article>
        );
      })}
    </div>
  );
}
