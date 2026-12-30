"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { errorText, translator } from "@/i18n/app";
import type { WholeRecord as Data } from "@/lib/server/records";
import { clinicDayKey, formatClinicDay } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import LifeLog from "./LifeLog";
import PrintButton from "./PrintButton";
import { send } from "./request";

/** The same data after it travelled as JSON, where every date became text. */
type Sent<T> = T extends Date
  ? string
  : T extends (infer Item)[]
    ? Sent<Item>[]
    : T extends object
      ? { [Key in keyof T]: Sent<T[Key]> }
      : T;

/** Puts the dates back. Named one by one: a patient's own words may look like a date. */
export function withDates(sent: Sent<Data>): Data {
  return {
    ...sent,
    joinedAt: new Date(sent.joinedAt),
    until: new Date(sent.until),
    appointments: sent.appointments.map((entry) => ({
      ...entry,
      startsAt: new Date(entry.startsAt),
      note: entry.note && { ...entry.note, writtenAt: new Date(entry.note.writtenAt) },
      prescription: entry.prescription && {
        ...entry.prescription,
        issuedAt: new Date(entry.prescription.issuedAt),
      },
    })),
    intakes: sent.intakes.map((entry) => ({
      ...entry,
      startedAt: new Date(entry.startedAt),
      submittedAt: entry.submittedAt ? new Date(entry.submittedAt) : null,
    })),
  };
}

/** The opened record: who it is about, the days it covers, and the log, oldest first. */
export function OpenRecord({
  record,
  locale,
  onClose,
}: {
  record: Data;
  locale: Locale;
  onClose: () => void;
}) {
  const t = translator(locale);
  const { fullName, dateOfBirth, knownConditions } = record.patient;
  const day = (dayKey: string) =>
    formatClinicDay(dayKey, locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div>
        <p>
          <strong dir="auto">{fullName}</strong>
        </p>
        {dateOfBirth && (
          <p>
            {t("dateOfBirth")}: {day(dateOfBirth)}
          </p>
        )}
        {knownConditions && (
          <p>
            {t("wholeRecordConditions")}: <span dir="auto">{knownConditions}</span>
          </p>
        )}
        <p className="muted">
          {t("wholeRecordDays")
            .replace("{from}", day(clinicDayKey(record.joinedAt)))
            .replace("{to}", day(clinicDayKey(record.until)))}
        </p>
      </div>
      <div className="tools noprint">
        <PrintButton label={t("print")} />
        <button type="button" className="btn outline" onClick={onClose}>
          {t("close")}
        </button>
      </div>
      <LifeLog record={record} locale={locale} oldestFirst />
    </>
  );
}

/**
 * The patient's whole record on their profile. It opens with their password only, and
 * lives in this page's memory: closing it, reloading or leaving the page puts it away.
 */
export default function WholeRecord({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const [record, setRecord] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!record) return;
    heading.current?.focus();
    // The browser can keep a left page whole and show it again on "back", so the record
    // has to be off the page before this returns.
    const putAway = () => flushSync(() => setRecord(null));
    window.addEventListener("pagehide", putAway);
    return () => window.removeEventListener("pagehide", putAway);
  }, [record]);

  function close() {
    setRecord(null);
    heading.current?.focus();
  }

  async function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setProblem("");
    const result = await send<Sent<Data>>("/api/profile/record", { password });
    setBusy(false);
    if (!result.ok) return setProblem(errorText(locale, result.code));
    setRecord(withDates(result.data));
  }

  return (
    <section
      className={`panel stack whole-record${record ? " open" : ""}`}
      aria-labelledby="whole-record"
    >
      <h2 id="whole-record" ref={heading} tabIndex={-1}>
        {t("wholeRecordTitle")}
      </h2>
      {record ? (
        <OpenRecord record={record} locale={locale} onClose={close} />
      ) : (
        <form className="stack" onSubmit={open}>
          <p>{t("wholeRecordLead")}</p>
          <label className="field">
            {t("password")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? t("working") : t("wholeRecordOpen")}
          </button>
        </form>
      )}
    </section>
  );
}
