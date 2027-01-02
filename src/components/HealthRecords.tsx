"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import { translator } from "@/i18n/app";
import type { OwnRecord as Data } from "@/lib/server/files";
import type { Locale } from "@/packages/clinical-protocol";
import EarlierFiles, { useEarlierFiles } from "./EarlierFiles";
import LifeLog from "./LifeLog";
import PersonFacts from "./PersonFacts";
import PrintButton from "./PrintButton";
import { RecordPassword, useOwnRecord } from "./RecordPassword";
import { useConsent } from "./useConsent";

/** The opened record: who it is about, then the log with what comes next on top, with the buttons that continue, open or remove answers. */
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
      <div className="panel">
        <PersonFacts
          name={record.patient.fullName}
          dateOfBirth={record.patient.dateOfBirth}
          knownConditions={record.patient.knownConditions}
          locale={locale}
        />
      </div>
      <LifeLog record={record} locale={locale} onRemoved={onRemoved} />
    </>
  );
}

/** The health records page. Nothing of the record is on it before the password. */
export default function HealthRecords({
  locale,
  consented,
  fileCount,
}: {
  locale: Locale;
  consented: boolean;
  fileCount: number;
}) {
  const t = translator(locale);
  const { record, setRecord, close, heading } = useOwnRecord();
  const [problem, setProblem] = useState("");
  const consent = useConsent(locale, consented, setProblem);
  const router = useRouter();
  // The router keeps the page as it came: "back" would show the old number of files, and
  // ask again for a permission that was given with the first one.
  const files = useEarlierFiles(locale, fileCount, consent, () =>
    startTransition(() => router.refresh()),
  );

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
              onOpen={setRecord}
            />
          </div>
        </div>
      )}
      <br />
      <EarlierFiles files={files} opened={record} locale={locale}>
        {consent.box}
        {consent.box && problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}
      </EarlierFiles>
    </>
  );
}
