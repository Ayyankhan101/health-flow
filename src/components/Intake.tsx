"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import {
  errorText,
  LANGUAGE_NAMES,
  SPECIALTIES,
  specialtyLabel,
  translator,
} from "@/i18n/app";
import type { Draft } from "@/lib/server/intake";
import type { RedFlag } from "@/lib/server/reports";
import type { BookedAppointment } from "@/lib/visit-for-answers";
import {
  LOCALES,
  OPENING_QUESTION,
  type Locale,
  type SlotKey,
} from "@/packages/clinical-protocol";
import ActionButton from "./ActionButton";
import DraftBlocks from "./DraftBlocks";
import EarlierFiles, { useEarlierFiles } from "./EarlierFiles";
import Link, { LoadingBar } from "./Link";
import ReadAloud, { useReadAloud } from "./ReadAloud";
import RedFlagNotice from "./RedFlagNotice";
import { send } from "./request";
import { handOver, pageAfterSubmit, submitReport } from "./submit-report";
import { useChange } from "./useChange";
import { useConsent } from "./useConsent";
import VoiceInput, { useVoice } from "./VoiceInput";

const MAX_DESCRIPTION = 3000;
const MAX_ANSWER = 1000;
/** Refusals that mean the draft on this page is not the one on the server any more. */
const OUTDATED = [
  "stale_question",
  "not_in_progress",
  "not_ready",
  "already_saved",
  "not_found",
  // The page was open for longer than its pass lasts. The draft comes with a new one.
  "password_needed",
];

/** The three windows, in order. Only one is on the screen. */
const STEPS = [
  { name: "stepWords", title: "intakeTitle", lead: "intakeLead" },
  { name: "stepQuestions", title: "questionsTitle", lead: "questionsLead" },
  { name: "stepCheck", title: "reviewDetails", lead: "checkLead" },
] as const;

/** A report the patient finished earlier and has not sent anywhere yet. */
export interface SavedReport {
  submissionId: string;
  /** The type of doctor it was answered for, so it is not sent to another by mistake. */
  specialty: string | null;
  /** Formatted on the server, like `BookedAppointment.when`. */
  when: string;
  warning: RedFlag["severity"] | null;
}

/** Where the patient goes after saving, with what the summary's page needs to open. */
interface Next {
  href: string;
  submissionId: string;
  redFlag: RedFlag | null;
  pass: string;
}

/**
 * Three windows, one after the other: the patient's own words, the questions, then the
 * summary to approve. Approving it sends it to the doctor of the visit.
 */
export default function Intake({
  locale,
  initial,
  loadedAt = 0,
  consented,
  initialStarted = null,
  appointment = null,
  closed = null,
  saved = null,
  readsAloud = false,
  fileCount = 0,
}: {
  locale: Locale;
  initial: Draft | null;
  /** When the server read `initial`. A new value means that it was read again. */
  loadedAt?: number;
  consented: boolean;
  /** When `initial` was started, formatted on the server. */
  initialStarted?: string | null;
  appointment?: BookedAppointment | null;
  /** Why the visit that the patient came from takes no answers any more. */
  closed?: string | null;
  saved?: SavedReport | null;
  /** Whether there is a voice service that can read the questions. */
  readsAloud?: boolean;
  /** How many files from earlier visits the patient has saved. */
  fileCount?: number;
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
  // Saved, with a warning that the patient has to see before the next page.
  const [next, setNext] = useState<Next | null>(null);
  const consent = useConsent(locale, consented, setProblem);
  const files = useEarlierFiles(locale, fileCount, consent);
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

  const step = describing ? 1 : draft.question ? 2 : 3;
  // A new window starts at its top, a new question at its own, with the focus on it.
  const heading = useRef<HTMLHeadingElement>(null);
  const buttons = useRef<HTMLDivElement>(null);
  const place = step === 2 ? `${draft!.question!.id} ${draft!.askedAgain}` : "";
  const shown = useRef({ step, place });
  useEffect(() => {
    const before = shown.current;
    if (before.step === step && before.place === place) return;
    shown.current = { step, place };
    // The next question comes where the last one was: its answer box stays in sight.
    if (before.step === step) heading.current?.scrollIntoView();
    else {
      window.scrollTo({ top: 0 });
      // On a phone the first question's buttons can be below: move just far enough.
      buttons.current?.scrollIntoView({ block: "nearest" });
    }
    heading.current?.focus({ preventScroll: true });
  }, [step, place]);

  /** Reads the draft again when a refusal means that this one is out of date. */
  function takesOver(code: string) {
    // Not while describing: loading the draft again would drop the words typed.
    if (describing || !OUTDATED.includes(code)) return false;
    // There is no saved summary yet to open with the password: trying again is enough.
    setProblem(errorText(locale, code === "password_needed" ? "server_error" : code));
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

  /** To the saved summary or the visit, in place of this page: its draft is closed. */
  function leave({ href, submissionId, ...handed }: Next) {
    setBusy(true);
    if (href.startsWith("/report/")) handOver(submissionId, handed);
    router.replace(href);
    // Empties the router's memory: "back" would bring the draft again, with its pass.
    router.refresh();
  }

  /** Stays busy until the page changes, so nothing can be sent twice. */
  async function submit() {
    if (!draft) return;
    setBusy(true);
    setProblem("");
    if (!(await consent.ensure())) return setBusy(false);
    const visit = appointment?.id ?? null;
    const result = await submitReport({
      submissionId: draft.submissionId,
      pass: draft.pass,
      knownWarning: draft.redFlag,
      appointmentId: visit,
      onSaved: ({ content }, warned) => {
        if (!warned) return;
        setDraft({ ...draft, redFlag: content.redFlag });
        // Loading this page again, for another language, would go on to the appointments
        // once the visit has the summary. Without the visit in the address it stays.
        window.history.replaceState(null, "", "/intake?appointment=none");
        window.scrollTo({ top: 0 });
      },
    });
    if (result.ok) {
      const next = {
        href: pageAfterSubmit(draft.submissionId, visit, result),
        submissionId: draft.submissionId,
        redFlag: result.content.redFlag,
        pass: result.pass,
      };
      if (!result.warned) return leave(next);
      // The patient goes on after reading it: the next page can ask for the password.
      setNext(next);
      setBusy(false);
      return;
    }
    setBusy(false);
    consent.refused(result.code);
    if (!takesOver(result.code)) setProblem(errorText(locale, result.code));
  }

  async function sendSaved() {
    if (!appointment || !saved) return;
    setBusy(true);
    setProblem("");
    // Permission may have been taken back since the answers were saved.
    if (!(await consent.ensure())) return setBusy(false);
    const { submissionId } = saved;
    const result = await send(`/api/appointments/${appointment.id}/attach`, {
      submissionId,
    });
    if (result.ok) {
      const done = { refused: null, warned: false };
      router.replace(pageAfterSubmit(submissionId, appointment.id, done));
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
  const { title, lead } = STEPS[step - 1]!;
  // Answers saved earlier can go to this visit, until new ones are begun.
  const offered = step === 1 && !rewriting && appointment && saved;
  // Straight from booking, in whichever window the draft was left.
  const justBooked =
    appointment && !appointment.picked && !rewriting && draft === initial;
  const otherField =
    appointment && draft?.specialty && draft.specialty !== appointment.specialty;
  const visit = appointment && (
    <>
      <b>{appointment.doctorName}</b> · {appointment.when} · {t("pakistanTime")}
    </>
  );
  // Answering can take longer than the time is kept, so paying first is offered here.
  const payFirst = appointment?.payBy && (
    <p className="pay-by small">
      {appointment.payBy}
      {!busy && (
        <Link className="more" href={`/appointments/${appointment.id}#pay`}>
          {t("payNow")}
        </Link>
      )}
    </p>
  );
  return (
    <>
      <h1 ref={step === 2 ? undefined : heading} tabIndex={-1}>
        {t(title)}
      </h1>
      {/* Saved already: there is nothing left here to change or approve. */}
      {!next && <p className="muted">{t(lead)}</p>}
      <ol className="intake-steps">
        {STEPS.map(({ name }, index) => (
          <li
            key={name}
            className={index + 1 < step ? "done" : undefined}
            aria-current={index + 1 === step ? "step" : undefined}
          >
            <span className="index">{index + 1}</span>
            {t(name)}
          </li>
        ))}
      </ol>
      <div className="intake-page">
        <div className="intake-sheet">
          <RedFlagNotice
            redFlag={
              offered && saved.warning
                ? { severity: saved.warning }
                : (draft?.redFlag ?? null)
            }
            locale={locale}
          />
          {justBooked && (
            <div className="success booked-banner" role="status">
              <h2>{t("booked")}</h2>
              <p>{visit}</p>
              {payFirst}
              {step === 1 && <p>{t("bookedNextStep")}</p>}
              <div className="tools">
                <Link className="btn outline" href="/appointments">
                  {t("skipForNow")}
                </Link>
                <span className="small">{t("skipForNowHint")}</span>
              </div>
            </div>
          )}
          {appointment && !justBooked && (
            <p className="for-visit small">
              {t("answersFor")} {visit}
              {appointment.picked && step !== 2 && !busy && (
                <Link className="more" href="/intake?appointment=none" replace>
                  {t("somethingElse")}
                </Link>
              )}
            </p>
          )}
          {!justBooked && payFirst}
          {step !== 1 && resumed && (
            <p className="small muted">
              {t("startedOn")} {initialStarted}
            </p>
          )}
          {closed && <p className="warn">{errorText(locale, closed)}</p>}
          {step !== 1 && draft?.specialty && !appointment && (
            <p className="small muted">
              {t("questionsFor")} {specialtyLabel(draft.specialty, locale)}
            </p>
          )}
          {step !== 1 && otherField && (
            <p className="warn">
              {t("otherFieldAnswered")
                .replace("{answered}", specialtyLabel(draft.specialty!, locale))
                .replace("{booked}", specialtyLabel(appointment.specialty, locale))
                .replace("{button}", t("editWords"))}
            </p>
          )}

          {step === 1 && (
            <>
              {offered && (
                <div className="panel stack saved-answers">
                  <h2>{t("savedAnswersTitle")}</h2>
                  <p className="small muted">
                    {t("savedOn")} {saved.when}
                    {saved.specialty && (
                      <>
                        <br />
                        {t("questionsFor")} {specialtyLabel(saved.specialty, locale)}
                      </>
                    )}
                  </p>
                  {consent.box}
                  <div className="tools">
                    <button
                      type="button"
                      className="btn"
                      disabled={busy || listening}
                      onClick={sendSaved}
                    >
                      {busy ? t("working") : t("sendSavedAnswers")}
                    </button>
                    {/* To read them first. That page asks for the password. */}
                    <Link
                      className="btn outline"
                      href={`/report/${saved.submissionId}?appointment=${appointment.id}`}
                    >
                      {t("reportOpen")}
                    </Link>
                  </div>
                </div>
              )}
              <Step title={t("ownWords")} aside={<Languages locale={locale} />}>
                {rewriting && (
                  <p className="warn">
                    {t(
                      draft?.redFlag?.severity === "emergency"
                        ? "editWordsWarned"
                        : "editWordsWarning",
                    )}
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
            </>
          )}

          {step === 2 && draft?.question && (
            <>
              {resumed && (
                <p className="quote first-words" dir="auto">
                  {draft.description}
                </p>
              )}
              <Step
                headingRef={heading}
                title={t("questionCount")
                  .replace("{n}", String(draft.progress?.number))
                  .replace("{total}", String(draft.progress?.total))}
                aside={<Languages locale={locale} />}
              >
                <form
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
                  <div className="tools" ref={buttons}>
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
            </>
          )}

          {step === 3 && draft && (
            <>
              <DraftBlocks
                content={draft.summary}
                locale={locale}
                action={next ? undefined : lineAction}
              />
              {consent.box}
              <EarlierFiles files={files} locale={locale} disabled={busy || listening} />
            </>
          )}

          {step !== 1 && draft && !next && (
            <div className="tools">
              {step === 2 && (
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy || listening}
                  onClick={editWords}
                >
                  {t("editWords")}
                </button>
              )}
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
            </div>
          )}

          <div className="sheet-actions">
            {/* Here, because this bar is in sight wherever the button was. */}
            {problem && (
              <p className="error" role="alert">
                {problem}
              </p>
            )}
            {next && (
              <p className="success" role="status">
                {t("submitted")}
              </p>
            )}
            <span>{t("notEmergencyService")}</span>
            {step === 1 && (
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
            )}
            {step === 3 && (
              <button
                type="button"
                className="btn big"
                // The next page would take the file that is on its way with it.
                disabled={busy || listening || files.adding !== ""}
                onClick={next ? () => leave(next) : submit}
              >
                {busy
                  ? t("working")
                  : next
                    ? t("reportOpen")
                    : appointment
                      ? t("approveAndSend").replace("{doctor}", appointment.doctorName)
                      : t("approveAndSave")}
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function Step({
  title,
  headingRef,
  aside,
  children,
}: {
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  aside: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="step">
      <div className="step-head">
        <h2 ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Languages({ locale }: { locale: Locale }) {
  const { loading, change } = useChange();
  return (
    <div className="tabrow">
      {loading && <LoadingBar />}
      {LOCALES.map((entry) => (
        <button
          key={entry}
          type="button"
          className={entry === locale ? "on" : ""}
          aria-pressed={entry === locale}
          onClick={() => change("/api/locale", { locale: entry })}
        >
          {LANGUAGE_NAMES[entry]}
        </button>
      ))}
    </div>
  );
}
