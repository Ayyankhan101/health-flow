import { translator } from "@/i18n/app";
import type { PatientRecord } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import RecordAppointment from "./RecordAppointment";
import RecordCard from "./RecordCard";
import RecordIntake from "./RecordIntake";

/**
 * The patient's lifelong log, newest first: every appointment and every intake in one
 * list, down to the day the account was created.
 */
export default function LifeLog({
  record,
  locale,
}: {
  record: PatientRecord;
  locale: Locale;
}) {
  const t = translator(locale);
  const entries = [
    ...record.appointments.map((entry) => ({
      at: entry.startsAt,
      card:
        entry.status === "completed" ? (
          <RecordCard key={entry.appointmentId} entry={entry} locale={locale} />
        ) : (
          <RecordAppointment key={entry.appointmentId} entry={entry} locale={locale} />
        ),
    })),
    ...record.intakes.map((entry) => ({
      at: entry.submittedAt ?? entry.startedAt,
      card: <RecordIntake key={entry.submissionId} entry={entry} locale={locale} />,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <div className="stack panel-list">
      {entries.map((entry) => entry.card)}
      <article className="panel">
        <p className="muted">
          {formatInClinicTime(record.joinedAt.toISOString(), locale)}
        </p>
        <p>{t("logAccountCreated")}</p>
      </article>
    </div>
  );
}
