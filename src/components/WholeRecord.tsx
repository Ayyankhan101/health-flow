"use client";

import { translator } from "@/i18n/app";
import type { WholeRecord as Data } from "@/lib/server/records";
import { clinicDayKey, formatClinicDay } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import LifeLog from "./LifeLog";
import PrintButton from "./PrintButton";
import { RecordPassword, useOwnRecord } from "./RecordPassword";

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

/** The patient's whole record on their profile. It opens with their password only. */
export default function WholeRecord({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { record, setRecord, close, heading } = useOwnRecord();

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
        <>
          <p>{t("wholeRecordLead")}</p>
          <RecordPassword
            locale={locale}
            openLabel={t("wholeRecordOpen")}
            onOpen={setRecord}
          />
        </>
      )}
    </section>
  );
}
