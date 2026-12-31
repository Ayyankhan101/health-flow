"use client";

import { useEffect, useRef, useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { OpenedReport } from "@/lib/server/report-page";
import type { Locale } from "@/packages/clinical-protocol";
import PatientReport from "./PatientReport";
import { PasswordForm, useOwnRecord } from "./RecordPassword";
import RedFlagNotice from "./RedFlagNotice";
import { send } from "./request";
import { forgetHandedOver, handedOver, type Saved } from "./submit-report";

/** The opened summary, with its warning on top. */
export function OpenReport({
  opened: { view, pass },
  locale,
  onSaved,
}: {
  opened: OpenedReport;
  locale: Locale;
  onSaved: (saved: Saved, settled: boolean) => void;
}) {
  const t = translator(locale);
  const { refusal, ...report } = view;
  const readOnly = report.holder.reviewed || report.status === "discarded";
  return (
    <>
      {!readOnly && <p className="muted">{t("reportLead")}</p>}
      <RedFlagNotice redFlag={report.content.redFlag} locale={locale} />
      {refusal && (
        <p className="warn" role="alert">
          {errorText(locale, refusal)}
        </p>
      )}
      <PatientReport {...report} pass={pass} locale={locale} onSaved={onSaved} />
    </>
  );
}

/**
 * The page of one saved summary. Nothing of it is on the page before the password, except
 * right after the patient saved it, when the summary was on their screen a moment ago.
 */
export default function ReportGate({
  submissionId,
  appointment,
  refused,
  locale,
}: {
  submissionId: string;
  /** The visit it is for, "none" when the patient wants no visit, or empty. */
  appointment: string;
  /** Why a visit did not take it, or empty. */
  refused: string;
  locale: Locale;
}) {
  const t = translator(locale);
  const { record: opened, setRecord: setOpened, heading } = useOwnRecord<OpenedReport>();
  const [justSaved, setJustSaved] = useState(() => handedOver(submissionId));
  const [opening, setOpening] = useState(justSaved !== null);
  const [problem, setProblem] = useState("");
  const turn = useRef(0);

  const ask = (key: { password: string } | { pass: string }) =>
    send<OpenedReport>(`/api/reports/${submissionId}/open`, {
      ...key,
      appointment,
      refused,
    });

  /** Gives back why it did not open. */
  async function open(key: { password: string } | { pass: string }) {
    const mine = ++turn.current;
    setProblem("");
    const result = await ask(key);
    // The page was left before the answer came, and can be shown again by "back".
    if (mine !== turn.current) return null;
    if (!result.ok) return result.code;
    setOpened(result.data);
    setJustSaved(null);
    return null;
  }

  /** Reads the open summary again. It stays as it is when that fails. */
  async function reload(pass: string) {
    const mine = ++turn.current;
    const result = await ask({ pass });
    // Only the last answer counts, and none after the summary was put away.
    if (mine !== turn.current) return;
    if (result.ok) setOpened((shown) => shown && result.data);
    setProblem(result.ok ? "" : errorText(locale, result.code));
  }

  useEffect(() => {
    const leave = () => void (turn.current += 1);
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);

  useEffect(() => {
    forgetHandedOver();
    if (!justSaved) return;
    void open({ pass: justSaved.pass }).then((code) => {
      setOpening(false);
      if (code) setProblem(errorText(locale, code));
    });
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The address changes when the patient turns down a visit, and the names and times in
  // the summary were written on the server in the language of that moment.
  const asked = `${appointment} ${refused} ${locale}`;
  const answered = useRef(asked);
  useEffect(() => {
    if (answered.current === asked) return;
    answered.current = asked;
    if (opened) void reload(opened.pass);
  });

  function saved({ version, content, pass }: Saved, settled: boolean) {
    // The saved lines and a new warning do not wait for the summary to be read again,
    // which is for the rest: the doctor who has it now, or why the visit did not take it.
    setOpened((shown) => shown && { pass, view: { ...shown.view, version, content } });
    if (settled) void reload(pass);
  }

  return (
    <>
      <h1 ref={heading} tabIndex={-1}>
        {t("summaryTitle")}
      </h1>
      {!opened && <RedFlagNotice redFlag={justSaved?.redFlag ?? null} locale={locale} />}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {opened ? (
        <OpenReport opened={opened} locale={locale} onSaved={saved} />
      ) : opening ? (
        <p className="muted" role="status">
          {t("working")}
        </p>
      ) : (
        <div className="stack">
          <p className="muted">{t("reportPassword")}</p>
          <div className="panel">
            <PasswordForm
              locale={locale}
              openLabel={t("reportOpen")}
              open={(password) => open({ password })}
            />
          </div>
        </div>
      )}
    </>
  );
}
