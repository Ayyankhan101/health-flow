"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText, translator } from "@/i18n/app";
import { draftBlocks, withChanges } from "@/lib/draft-blocks";
import type { ReportContent, ReportHolder } from "@/lib/server/reports";
import type { BookedAppointment } from "@/lib/visit-for-answers";
import type { Locale, SlotKey } from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import DraftBlocks from "./DraftBlocks";
import Link from "./Link";
import { pageAfterSubmit, submitReport, type Saved } from "./submit-report";
import { useConsent } from "./useConsent";
import VoiceInput, { useVoice } from "./VoiceInput";

const MAX_LINE = 2000;

type Texts = Partial<Record<SlotKey, string>>;

/**
 * The summary the patient saved. Each line can be rewritten by typing or voice; the
 * changes stay on this page until the patient saves them or sends them to the doctor.
 */
export default function PatientReport({
  submissionId,
  status,
  version,
  content,
  holder,
  sendTo = null,
  consented,
  pass,
  onSaved,
  locale,
}: {
  submissionId: string;
  status: string;
  /** The version on screen. A newer one has the changes in it. */
  version: number;
  content: ReportContent;
  holder: ReportHolder;
  /** The visit that is waiting for this summary. */
  sendTo?: BookedAppointment | null;
  consented: boolean;
  /** Shows that the patient gave their password for this report. */
  pass: string;
  /**
   * Saved, and the patient stays here: the page has to show it as it is now. It is not
   * settled while the visit is still being asked.
   */
  onSaved: (saved: Saved, settled: boolean) => void;
  locale: Locale;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [texts, setTexts] = useState<Texts>({});
  const [open, setOpen] = useState<SlotKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState("");
  const consent = useConsent(locale, consented, setProblem);
  const voice = useVoice(
    locale,
    () => {
      setProblem("");
      return consent.ensure();
    },
    consent.refused,
  );
  const [shown, setShown] = useState(version);
  if (version !== shown) {
    setShown(version);
    setTexts({});
    setOpen(null);
  }

  const { complaint, answers } = draftBlocks(content, locale);
  const lines = complaint ? [complaint, ...answers] : answers;
  const before = (slot: SlotKey) => lines.find((line) => line.slot === slot)?.text ?? "";
  // A line put back as it was is not a change.
  const changes = Object.fromEntries(
    content.items.flatMap(({ slot }) => {
      const text = texts[slot]?.trim();
      return text === undefined || text === before(slot) ? [] : [[slot, text]];
    }),
  ) as Texts;
  const changed = Object.keys(changes).length > 0;
  // The open line keeps its place while it is written, even with an empty box.
  const visible = open ? { ...changes, [open]: undefined } : changes;

  const readOnly = holder.reviewed || status === "discarded";
  const waiting = busy || voice.listening;

  function openLine(slot: SlotKey | null) {
    voice.reset();
    setSaved(false);
    setOpen(slot);
  }

  function undo(slot: SlotKey) {
    setTexts(({ [slot]: _undone, ...others }) => others);
    if (open === slot) openLine(null);
  }

  async function save() {
    setBusy(true);
    setSaved(false);
    setProblem("");
    if (!(await consent.ensure())) return setBusy(false);
    const visit = sendTo?.id ?? null;
    const result = await submitReport({
      submissionId,
      pass,
      edits: changes,
      knownWarning: content.redFlag,
      appointmentId: visit,
      // The last check raised a warning. It is shown on top of this page.
      onSaved: (now, warned) => {
        if (!warned) return;
        onSaved(now, false);
        window.scrollTo({ top: 0 });
      },
    });
    if (!result.ok) {
      setBusy(false);
      consent.refused(result.code);
      return setProblem(errorText(locale, result.code));
    }
    // Stay busy until the page changes, so it cannot be sent twice.
    if (visit && !result.refused && !result.warned) {
      return router.push(pageAfterSubmit(submissionId, visit, result));
    }
    // The answers are saved; only sending them to this visit was refused.
    if (result.refused) setProblem(errorText(locale, result.refused));
    setBusy(false);
    setSaved(true);
    onSaved(result, true);
  }

  const lineAction = (line: { slot: SlotKey; label: string }, missing: boolean) => {
    const { slot } = line;
    if (open === slot) {
      const text = texts[slot] ?? before(slot);
      const write = (change: (before: string) => string) =>
        setTexts((now) => ({ ...now, [slot]: change(now[slot] ?? before(slot)) }));
      return (
        <div className="stack line-edit">
          <VoiceInput {...voice.boxFor(text, write)} disabled={busy} max={MAX_LINE}>
            <textarea
              autoFocus
              // What is typed after the tap on "save" would not be saved.
              readOnly={busy}
              rows={2}
              dir={text ? "auto" : undefined}
              maxLength={MAX_LINE}
              aria-label={line.label}
              value={text}
              onChange={(event) => {
                const { value } = event.target;
                write(() => value);
              }}
            />
          </VoiceInput>
          <div className="tools">
            <button
              type="button"
              className="btn"
              disabled={waiting}
              onClick={() => openLine(null)}
            >
              {t("changeDone")}
            </button>
            <button
              type="button"
              className="btn outline"
              disabled={waiting}
              onClick={() => undo(slot)}
            >
              {t("undoChange")}
            </button>
          </div>
        </div>
      );
    }
    const label = missing ? t("answerNow") : t("change");
    return (
      <span className="row tools">
        <button
          type="button"
          className="btn outline"
          aria-label={`${label}: ${line.label}`}
          disabled={waiting}
          onClick={() => openLine(slot)}
        >
          {label}
        </button>
        {slot in changes && (
          <>
            <span className="tag pending">{t("changedNotSent")}</span>
            <button
              type="button"
              className="btn outline"
              aria-label={`${t("undoChange")}: ${line.label}`}
              disabled={waiting}
              onClick={() => undo(slot)}
            >
              {t("undoChange")}
            </button>
          </>
        )}
      </span>
    );
  };

  // A doctor gets the answers of a visit with a fee once it is paid.
  const delivered = holder.doctorName !== null && !holder.awaitsPayment;
  const saveLabel = delivered
    ? t("sendChanges")
    : sendTo
      ? t("sendTo").replace("{doctor}", sendTo.doctorName)
      : t("saveChanges");
  // Saved already and going nowhere new: there is something to do only after a change.
  const nothingToSave = !changed && !sendTo;
  const unsent = !holder.doctorName && !readOnly;

  return (
    <div className="stack">
      {holder.doctorName && (
        <p className="row tools">
          <span className={delivered ? "tag" : "tag pending"}>
            {t(delivered ? "answersSent" : "answersSaved")}
          </span>
          <b>{holder.doctorName}</b>
        </p>
      )}
      {holder.reviewed && <p className="quiet">{t("err_already_reviewed")}</p>}
      {unsent && !changed && !saved && !problem && (
        <p className="success">{t("submitted")}</p>
      )}
      {sendTo && (
        <p className="for-visit small">
          {t("answersFor")} <b>{sendTo.doctorName}</b> · {sendTo.when} ·{" "}
          {t("pakistanTime")}
          {sendTo.picked && !busy && (
            <Link
              className="more"
              href={`/report/${submissionId}?appointment=none`}
              replace
            >
              {t("somethingElse")}
            </Link>
          )}
        </p>
      )}

      <DraftBlocks
        content={withChanges(content, visible)}
        locale={locale}
        action={readOnly ? undefined : lineAction}
      />

      {!readOnly && consent.box}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {saved && !problem && (
        <p className="success" role="status">
          {t(delivered ? "changesSent" : "submitted")}
        </p>
      )}
      <div className="tools">
        {!readOnly && (
          <button
            type="button"
            className="btn big"
            disabled={waiting || nothingToSave}
            onClick={save}
          >
            {busy ? t("working") : saveLabel}
          </button>
        )}
        {/* Going on to pay would drop a change that is not saved. */}
        {holder.canPay && !changed && !waiting && (
          <Link className="btn big" href={`/appointments/${holder.appointmentId}`}>
            {t("stepPay")}
          </Link>
        )}
        {holder.doctorName && (
          <Link className="btn outline" href="/appointments">
            {t("navAppointments")}
          </Link>
        )}
        {/* It would drop a change that is not saved, like the link to pay. */}
        {!readOnly && !changed && !waiting && (
          <Link className="btn outline" href="/records#files">
            {t("filesLink")}
          </Link>
        )}
        {unsent && (!sendTo || sendTo.picked) && (
          <Link className="btn alt" href="/doctors">
            {t("findDoctorWithReport")}
          </Link>
        )}
        {!holder.sent && (
          <ActionButton
            url={`/api/intake/${submissionId}`}
            method="DELETE"
            ask={t("removeDraftAsk")}
            className="btn danger"
            disabled={waiting}
            locale={locale}
            onDone={() => router.push("/intake")}
          >
            {t("removeDraft")}
          </ActionButton>
        )}
      </div>
    </div>
  );
}
