import { translator } from "@/i18n/app";
import type { PatientRecord } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import RecordAppointment from "./RecordAppointment";
import RecordCard from "./RecordCard";
import RecordIntake from "./RecordIntake";

/**
 * The patient's lifelong log: every appointment and every intake in one list, newest
 * first down to the day the account was created. `oldestFirst` turns it round, starting
 * with that day, and leaves out what changes an entry: it is there to be read and kept.
 */
export default function LifeLog({
  record,
  locale,
  oldestFirst = false,
  onRemoved,
}: {
  record: PatientRecord;
  locale: Locale;
  oldestFirst?: boolean;
  /** Told which answers the patient removed, to take them off the list. */
  onRemoved?: (submissionId: string) => void;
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
      card: (
        <RecordIntake
          key={entry.submissionId}
          entry={entry}
          locale={locale}
          readOnly={oldestFirst}
          onRemoved={onRemoved}
        />
      ),
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());
  const cards = [
    ...entries.map((entry) => entry.card),
    <article className="panel" key="account">
      <p className="muted">{formatInClinicTime(record.joinedAt.toISOString(), locale)}</p>
      <p>{t("logAccountCreated")}</p>
    </article>,
  ];

  return <div className="stack panel-list">{oldestFirst ? cards.reverse() : cards}</div>;
}
