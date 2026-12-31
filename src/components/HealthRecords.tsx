"use client";

import { translator } from "@/i18n/app";
import type { WholeRecord as Data } from "@/lib/server/records";
import type { Locale } from "@/packages/clinical-protocol";
import LifeLog from "./LifeLog";
import PrintButton from "./PrintButton";
import { RecordPassword, useOwnRecord } from "./RecordPassword";

/** The opened log, newest first, with the buttons that continue, open or remove answers. */
export function OpenRecords({
  record,
  locale,
  onClose,
  onRemoved,
}: {
  record: Data;
  locale: Locale;
  onClose: () => void;
  onRemoved: (submissionId: string) => void;
}) {
  const t = translator(locale);
  const empty = record.appointments.length === 0 && record.intakes.length === 0;
  return (
    <>
      <p className="muted">{empty ? t("noRecords") : t("recordsLead")}</p>
      <div className="tools noprint">
        {!empty && <PrintButton label={t("print")} />}
        <button type="button" className="btn outline" onClick={onClose}>
          {t("close")}
        </button>
      </div>
      <LifeLog record={record} locale={locale} onRemoved={onRemoved} />
    </>
  );
}

/** The health records page. Nothing of the record is on it before the password. */
export default function HealthRecords({ locale }: { locale: Locale }) {
  const t = translator(locale);
  const { record, setRecord, close, heading } = useOwnRecord();

  /** The password is not kept to load the list again, so the entry is taken off here. */
  function removed(submissionId: string) {
    setRecord(
      (shown) =>
        shown && {
          ...shown,
          intakes: shown.intakes.filter((entry) => entry.submissionId !== submissionId),
        },
    );
    heading.current?.focus();
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        {t("navRecords")}
      </h1>
      {record ? (
        <OpenRecords
          record={record}
          locale={locale}
          onClose={close}
          onRemoved={removed}
        />
      ) : (
        <div className="stack">
          <p className="muted">{t("recordsPassword")}</p>
          <div className="panel">
            <RecordPassword
              locale={locale}
              openLabel={t("recordsOpen")}
              coming
              onOpen={setRecord}
            />
          </div>
        </div>
      )}
    </>
  );
}
