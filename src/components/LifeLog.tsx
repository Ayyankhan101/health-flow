import type { ReactNode } from "react";
import { translator, type CopyKey } from "@/i18n/app";
import { sortRecord } from "@/lib/record-groups";
import type { PatientRecord, RecordIntake as Answers } from "@/lib/server/records";
import { formatInClinicTime } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import RecordAppointment from "./RecordAppointment";
import RecordCard from "./RecordCard";
import RecordIntake from "./RecordIntake";

/**
 * The patient's lifelong log: every appointment and every intake, sorted into groups.
 * What comes next stands first, then the past visits from the newest, down to the day the
 * account was created. `oldestFirst` starts with that day, and leaves out what changes an
 * entry: it is there to be read and kept.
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
  const { booked, unsent, past, others } = sortRecord(record);
  // On the profile the log stands one level deeper, under the title of its own section.
  const Title = oldestFirst ? "h3" : "h2";
  const row = oldestFirst ? "h4" : "h3";
  const inRow = oldestFirst ? "h5" : "h4";
  const inTurn = <T,>(entries: T[]) => (oldestFirst ? [...entries].reverse() : entries);

  const answersRow = (entry: Answers, heading: typeof row | typeof inRow) => (
    <RecordIntake
      key={entry.submissionId}
      entry={entry}
      locale={locale}
      heading={heading}
      readOnly={oldestFirst}
      onRemoved={onRemoved}
    />
  );
  const group = (title: CopyKey, rows: ReactNode[], lead?: CopyKey) =>
    rows.length > 0 && (
      <section className="record-group">
        <Title>{t(title)}</Title>
        {lead && <p className="muted noprint">{t(lead)}</p>}
        <div className="panel record-rows">{rows}</div>
      </section>
    );

  const firstDay = (
    <p className="first-day">
      <span className="when">
        {formatInClinicTime(record.joinedAt.toISOString(), locale)}
      </span>
      {t("logAccountCreated")}
    </p>
  );
  const pastVisits = group(
    "pastVisits",
    inTurn(past).map((entry) => (
      <RecordCard
        key={entry.appointmentId}
        entry={entry}
        locale={locale}
        heading={row}
        open={entry === past[0]}
      />
    )),
    "pastVisitsLead",
  );

  return (
    <div className="panel-list">
      {oldestFirst && firstDay}
      {oldestFirst && pastVisits}
      {group(
        "bookedVisits",
        booked.map(({ visit, answers }) => (
          <RecordAppointment
            key={visit.appointmentId}
            entry={visit}
            locale={locale}
            heading={row}
          >
            {/* Two visits can hold the same answers: each says how far its own doctor is. */}
            {answers &&
              answersRow(
                {
                  ...answers,
                  reviewed: visit.reviewed,
                  awaitsPayment: visit.awaitsPayment,
                },
                inRow,
              )}
          </RecordAppointment>
        )),
      )}
      {group(
        "unsentAnswers",
        inTurn(unsent).map((entry) => answersRow(entry, row)),
      )}
      {!oldestFirst && pastVisits}
      {others.length > 0 && (
        <details className="other-entries panel">
          <summary>
            <Title>{t("otherEntries")}</Title>
            <span className="tag off">{others.length}</span>
          </summary>
          <div className="record-rows">
            {inTurn(others).map((other) =>
              other.kind === "visit" ? (
                <RecordAppointment
                  key={other.visit.appointmentId}
                  entry={other.visit}
                  locale={locale}
                  heading={row}
                />
              ) : (
                answersRow(other.answers, row)
              ),
            )}
          </div>
        </details>
      )}
      {!oldestFirst && firstDay}
    </div>
  );
}
