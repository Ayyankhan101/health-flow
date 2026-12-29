"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  errorText,
  LANGUAGE_NAMES,
  SPECIALTIES,
  specialtyLabel,
  translator,
} from "@/i18n/app";
import { emergencyDialLinks } from "@/lib/emergency-numbers";
import type { Draft } from "@/lib/server/intake";
import {
  EMERGENCY_COPY,
  LOCALES,
  OPENING_QUESTION,
  URGENT_COPY,
  type Locale,
  type SlotKey,
} from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import DraftBlocks from "./DraftBlocks";
import ReadAloud, { useReadAloud } from "./ReadAloud";
import { send } from "./request";
import { useConsent } from "./useConsent";
import VoiceInput, { useVoice } from "./VoiceInput";

const MAX_DESCRIPTION = 3000;
const MAX_ANSWER = 1000;
/** Refusals that mean the draft on this page is not the one on the server any more. */
const OUTDATED = ["stale_question", "not_in_progress", "already_saved", "not_found"];

/** The appointment just booked, when the patient came here straight from booking. */
export interface BookedAppointment {
  id: string;
  doctorName: string;
  specialty: string;
  /** Formatted on the server: browsers and Node format some languages differently. */
  when: string;
}

/** A report the patient finished earlier and has not sent anywhere yet. */
export interface SavedReport {
  submissionId: string;
  /** The type of doctor it was answered for, so it is not sent to another by mistake. */
  specialty: string | null;
  /** Formatted on the server, like `BookedAppointment.when`. */
  when: string;
  words: string;
}

/** Describe, answer what is missing, then check the report. */
export default function Intake({
  locale,
  initial,
  loadedAt = 0,
  consented,
  initialStarted = null,
  appointment = null,
  saved = null,
  readsAloud = false,
}: {
  locale: Locale;
  initial: Draft | null;
  /** When the server read `initial`. A new value means that it was read again. */
  loadedAt?: number;
  consented: boolean;
  /** When `initial` was started, formatted on the server. */
  initialStarted?: string | null;
  appointment?: BookedAppointment | null;
  saved?: SavedReport | null;
  /** Whether there is a voice service that can read the questions. */
  readsAloud?: boolean;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [description, setDescription] = useState(initial?.description ?? "");
  // The first words are open again. The draft stays as it is until they are sent.
  const [rewriting, setRewriting] = useState(false);
  const [doctorType, setDoctorType] = useState(SPECIALTIES[0]!.value);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const consent = useConsent(locale, consented, setProblem);
  const voice = useVoice(
    locale,
    () => {
      setProblem("");
      aloud.giveWay();
      return consent.ensure();
    },
    consent.refused,
  );
  const { listening } = voice;
  const describing = !draft || rewriting;
  const aloud = useReadAloud(
    locale,
    readsAloud,
    !describing && draft.question
      ? { draft: draft.submissionId, id: draft.question.id, again: draft.askedAgain }
      : null,
    listening,
    takesOver,
  );

  // Another tab changed the draft: take over what the server sends instead of it.
  // Compared by load, because a draft removed there leaves nothing to compare.
  const [outdated, setOutdated] = useState<number | null>(null);
  if (outdated !== null && loadedAt !== outdated) {
    setOutdated(null);
    setDraft(initial);
    setDescription(initial?.description ?? "");
    setAnswer("");
    voice.reset();
  }

  // The summary above grows with each answer and would push the next question away.
  const questionForm = useRef<HTMLFormElement>(null);
  const answered = draft !== initial;
  useEffect(() => {
    if (answered) questionForm.current?.scrollIntoView({ block: "nearest" });
  }, [draft, answered]);

  /** Reads the draft again when a refusal means that this one is out of date. */
  function takesOver(code: string) {
    // Not while describing: loading the draft again would drop the words typed.
    if (describing || !OUTDATED.includes(code)) return false;
    setProblem(errorText(locale, code));
    setOutdated(loadedAt);
    router.refresh();
    return true;
  }

  /** Puts the open box and the microphone back to how a new question finds them. */
  function resetBox() {
    setAnswer("");
    voice.reset();
  }

  async function run(
    work: () => Promise<{ ok: true; data: Draft } | { ok: false; code: string }>,
  ) {
    setBusy(true);
    setProblem("");
    aloud.stop();
    voice.clearProblem();
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      consent.refused(result.code);
      if (!takesOver(result.code)) setProblem(errorText(locale, result.code));
      return;
    }
    setDraft(result.data);
    setRewriting(false);
    resetBox();
  }

  async function start() {
    setProblem("");
    if (!(await consent.ensure())) return;
    await run(() =>
      send<Draft>("/api/intake", {
        description,
        locale,
        // The server asks what the booked doctor needs, or this type of doctor.
        appointmentId: appointment?.id,
        specialty: doctorType,
        replaces: draft?.submissionId,
      }),
    );
  }

  async function reply(skip: boolean) {
    if (!draft) return;
    setProblem("");
    // A draft can be older than the current consent text, or the permission withdrawn.
    if (!(await consent.ensure())) return;
    await run(() =>
      send<Draft>(`/api/intake/${draft.submissionId}`, {
        text: answer,
        skip,
        question: draft.question?.id,
      }),
    );
  }

  /** Asks an earlier question again; the old answer to it is deleted. */
  async function change(slot: SlotKey) {
    if (!draft) return;
    await run(() => send<Draft>(`/api/intake/${draft.submissionId}`, { change: slot }));
  }

  function editWords() {
    if (!draft) return;
    setDescription(draft.description);
    if (draft.specialty) setDoctorType(draft.specialty);
    setProblem("");
    resetBox();
    setRewriting(true);
  }

  async function sendSaved() {
    if (!appointment || !saved) return;
    setBusy(true);
    setProblem("");
    // Permission may have been taken back since the answers were saved.
    if (!(await consent.ensure())) return setBusy(false);
    const result = await send(`/api/appointments/${appointment.id}/attach`, {
      submissionId: saved.submissionId,
    });
    if (result.ok) {
      // Stay busy until the page changes, so it cannot be sent twice.
      router.push(`/appointments/${appointment.id}`);
      return;
    }
    setBusy(false);
    consent.refused(result.code);
    setProblem(errorText(locale, result.code));
  }

  const lineAction = (line: { slot: SlotKey; label: string }, missing: boolean) => {
    // The questions follow from the main problem, so that one is rewritten instead.
    const first = line.slot === "chief_complaint";
    const label = first ? t("editWords") : missing ? t("answerNow") : t("change");
    return (
      <button
        type="button"
        className="btn outline"
        aria-label={first ? undefined : `${label}: ${line.label}`}
        disabled={busy || listening}
        onClick={() => (first ? editWords() : change(line.slot))}
      >
        {label}
      </button>
    );
  };

  // Only a draft picked up from an earlier visit to the page, not one begun just now.
  const resumed = Boolean(
    draft && initial && draft.submissionId === initial.submissionId && initialStarted,
  );
  const emergency = draft?.redFlag?.severity === "emergency";
  return (
    <div className="intake-page">
      <div className="intake-sheet">
        {draft?.redFlag && (
          <div className={emergency ? "error" : "warn"} role="alert">
            {emergency ? (
              <>
                <h3>{EMERGENCY_COPY[locale].title}</h3>
                <p>{EMERGENCY_COPY[locale].body}</p>
                <p>
                  <b>{EMERGENCY_COPY[locale].instruction}</b>
                </p>
                <p className="tools">
                  {emergencyDialLinks(EMERGENCY_COPY[locale].numbers).map((link) => (
                    <a key={link.dial} className="btn danger" href={`tel:${link.dial}`}>
                      {link.label}
                    </a>
                  ))}
                </p>
              </>
            ) : (
              <>
                <h3>{URGENT_COPY[locale].title}</h3>
                <p>{URGENT_COPY[locale].body}</p>
              </>
            )}
          </div>
        )}
        {appointment && (
          <div className="success booked-banner" role="status">
            <h3>{t("booked")}</h3>
            <p>
              <b>{appointment.doctorName}</b> · {appointment.when} · {t("pakistanTime")}
            </p>
            <p>{t("bookedNextStep")}</p>
            <div className="tools">
              <Link className="btn outline" href="/appointments">
                {t("skipForNow")}
              </Link>
              <span className="small">{t("skipForNowHint")}</span>
            </div>
          </div>
        )}
        {appointment && saved && (
          <div className="panel stack saved-answers">
            <h3>{t("savedAnswersTitle")}</h3>
            <p className="small muted">
              {t("savedOn")} {saved.when}
              {saved.specialty && (
                <>
                  <br />
                  {t("questionsFor")} {specialtyLabel(saved.specialty, locale)}
                </>
              )}
            </p>
            {saved.words && (
              <p className="quote" dir="auto">
                {saved.words}
              </p>
            )}
            {consent.box}
            <button
              type="button"
              className="btn"
              disabled={busy || listening}
              onClick={sendSaved}
            >
              {busy ? t("working") : t("sendSavedAnswers")}
            </button>
          </div>
        )}
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}

        {draft && !describing && (
          <section className="stack">
            <h2>{t("summaryTitle")}</h2>
            {resumed && (
              <p className="small muted">
                {t("startedOn")} {initialStarted}
              </p>
            )}
            {draft.specialty && (
              <p className="small muted">
                {t("questionsFor")} {specialtyLabel(draft.specialty, locale)}
              </p>
            )}
            <DraftBlocks
              content={draft.summary}
              locale={locale}
              unfinished={draft.status === "in_progress"}
              action={lineAction}
            />
            {draft.status === "ready" && (
              <Link
                className="btn big"
                href={`/report/${draft.submissionId}${appointment ? `?appointment=${appointment.id}` : ""}`}
              >
                {appointment
                  ? t("checkAndSendTo").replace("{doctor}", appointment.doctorName)
                  : t("reviewDetails")}
              </Link>
            )}
          </section>
        )}

        {describing && (
          <>
            <Step number={1} title={t("ownWords")} aside={<Languages locale={locale} />}>
              {rewriting && (
                <p className="warn">
                  {t(emergency ? "editWordsWarned" : "editWordsWarning")}
                </p>
              )}
              {appointment ? (
                <p className="hint">
                  {t("questionsFor")} {specialtyLabel(appointment.specialty, locale)}
                </p>
              ) : (
                <label className="field doctor-type">
                  {t("doctorType")}
                  <select
                    value={doctorType}
                    onChange={(event) => setDoctorType(event.target.value)}
                  >
                    {SPECIALTIES.map((entry) => (
                      <option key={entry.value} value={entry.value}>
                        {entry.label[locale]}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {readsAloud && <p className="question">{OPENING_QUESTION[locale]}</p>}
              <ReadAloud controls={aloud.controls} disabled={listening} />
              <VoiceInput
                {...voice.boxFor(description, setDescription)}
                disabled={busy}
                max={MAX_DESCRIPTION}
              >
                <textarea
                  className="transcript"
                  // "auto" turns an empty box, and its example text, left to right.
                  dir={description ? "auto" : undefined}
                  maxLength={MAX_DESCRIPTION}
                  value={description}
                  placeholder={t("describePlaceholder")}
                  aria-label={t("ownWords")}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </VoiceInput>
              {consent.box}
            </Step>
            <Step number={2} title={t("questionsTitle")}>
              <p className="subtle">{t("questionsWaiting")}</p>
            </Step>
            <Step number={3} title={t("summaryTitle")}>
              <p className="subtle">{t("summaryWaiting")}</p>
            </Step>
          </>
        )}

        {!describing && draft?.question && draft.progress && (
          <Step
            title={t("questionCount")
              .replace("{n}", String(draft.progress.number))
              .replace("{total}", String(draft.progress.total))}
            aside={<Languages locale={locale} />}
          >
            <form
              ref={questionForm}
              className="stack"
              // A spoken answer can pass the limit; our own message is translated.
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void reply(false);
              }}
            >
              <p className={draft.askedAgain ? "warn" : "hint"} role="status">
                {draft.askedAgain ? t("askedAgain") : t("followUpHint")}
              </p>
              <label className="field" htmlFor="follow-up-answer">
                {draft.question.text[locale]}
              </label>
              <ReadAloud controls={aloud.controls} disabled={listening} />
              <VoiceInput
                {...voice.boxFor(answer, setAnswer)}
                disabled={busy}
                max={MAX_ANSWER}
              >
                <textarea
                  id="follow-up-answer"
                  dir={answer ? "auto" : undefined}
                  rows={2}
                  maxLength={MAX_ANSWER}
                  value={answer}
                  placeholder={t("answer")}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              </VoiceInput>
              <div className="tools">
                <button
                  type="submit"
                  className="btn"
                  disabled={busy || listening || !answer.trim()}
                >
                  {busy ? t("working") : t("send")}
                </button>
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy || listening}
                  onClick={() => reply(true)}
                >
                  {t("skip")}
                </button>
              </div>
            </form>
            {consent.box}
          </Step>
        )}

        <div className="sheet-actions">
          <span>{t("notEmergencyService")}</span>
          {describing ? (
            <span className="tools">
              {rewriting && (
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy || listening}
                  onClick={() => {
                    setRewriting(false);
                    setProblem("");
                    resetBox();
                  }}
                >
                  {t("backToAnswers")}
                </button>
              )}
              <button
                type="button"
                className="btn"
                disabled={busy || listening || !description.trim()}
                onClick={start}
              >
                {busy ? t("working") : t("continue")}
              </button>
            </span>
          ) : (
            <ActionButton
              // A new draft must not show what was said about the last one.
              key={draft.submissionId}
              url={`/api/intake/${draft.submissionId}`}
              method="DELETE"
              ask={t("removeDraftAsk")}
              className="btn danger"
              disabled={busy || listening}
              locale={locale}
              onDone={() => {
                setDraft(null);
                setDescription("");
                setProblem("");
                resetBox();
              }}
            >
              {t("removeDraft")}
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  );
}

function Step({
  number,
  title,
  aside,
  children,
}: {
  number?: 1 | 2 | 3;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={number ? `step s${number}` : "step"}>
      <div className="step-head">
        {number && <span className="index">{number}</span>}
        <h3>{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Languages({ locale }: { locale: Locale }) {
  const router = useRouter();
  return (
    <div className="tabrow">
      {LOCALES.map((entry) => (
        <button
          key={entry}
          type="button"
          className={entry === locale ? "on" : ""}
          aria-pressed={entry === locale}
          onClick={async () => {
            await send("/api/locale", { locale: entry });
            router.refresh();
          }}
        >
          {LANGUAGE_NAMES[entry]}
        </button>
      ))}
    </div>
  );
}
