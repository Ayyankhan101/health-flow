"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { errorText, translator } from "@/i18n/app";
import type { WholeRecord as Data } from "@/lib/server/records";
import type { Locale } from "@/packages/clinical-protocol";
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

/**
 * The patient's own record behind their password. Once opened it lives in this page's
 * memory: closing it, reloading or leaving the page puts it away. `heading` is what gets
 * the focus when it opens or closes.
 */
export function useOwnRecord() {
  const [record, setRecord] = useState<Data | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const open = record !== null;

  useEffect(() => {
    if (!open) return;
    heading.current?.focus();
    // The browser can keep a left page whole and show it again on "back", so the record
    // has to be off the page before this returns.
    const putAway = () => flushSync(() => setRecord(null));
    window.addEventListener("pagehide", putAway);
    return () => window.removeEventListener("pagehide", putAway);
  }, [open]);

  function close() {
    setRecord(null);
    heading.current?.focus();
  }

  return { record, setRecord, close, heading };
}

/** Asks for the password the patient signs in with, and fetches the record with it. */
export function RecordPassword({
  locale,
  openLabel,
  coming = false,
  onOpen,
}: {
  locale: Locale;
  openLabel: string;
  /** Visits still to come are wanted too. */
  coming?: boolean;
  onOpen: (record: Data) => void;
}) {
  const t = translator(locale);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function open(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setProblem("");
    const result = await send<Sent<Data>>("/api/profile/record", { password, coming });
    setBusy(false);
    if (!result.ok) return setProblem(errorText(locale, result.code));
    onOpen(withDates(result.data));
  }

  return (
    <form className="stack" onSubmit={open}>
      <label className="field">
        {t("password")}
        <input name="password" type="password" autoComplete="current-password" required />
      </label>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? t("working") : openLabel}
      </button>
    </form>
  );
}
