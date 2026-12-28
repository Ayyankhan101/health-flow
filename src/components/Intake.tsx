"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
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
  URGENT_COPY,
  type Locale,
} from "@/packages/clinical-protocol";
import DraftBlocks from "./DraftBlocks";
import Icon from "./Icon";
import { fileToBase64, send } from "./request";

/** A voice clip stops itself after two minutes (FR-07). */
const MAX_RECORDING_MS = 120_000;
/** The server gives up on a clip after 60 seconds; a lost connection never answers. */
const MAX_TRANSCRIBE_MS = 75_000;
const MAX_DESCRIPTION = 3000;
const MAX_ANSWER = 1000;

type VoiceState = "idle" | "starting" | "recording" | "transcribing" | "check";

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
  consented,
  initialStarted = null,
  appointment = null,
  saved = null,
}: {
  locale: Locale;
  initial: Draft | null;
  consented: boolean;
  /** When `initial` was started, formatted on the server. */
  initialStarted?: string | null;
  appointment?: BookedAppointment | null;
  saved?: SavedReport | null;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [agreed, setAgreed] = useState(consented);
  const [granted, setGranted] = useState(consented);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [doctorType, setDoctorType] = useState(SPECIALTIES[0]!.value);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [voice, setVoice] = useState<VoiceState>("idle");
  const [voiceProblem, setVoiceProblem] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const gone = useRef(false);
  // Moving on now would lose the words still being spoken or written out.
  const listening = voice !== "idle" && voice !== "check";

  // Leaving the page turns the microphone off, and that clip is sent nowhere.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  // The summary above grows with each answer and would push the next question away.
  const questionForm = useRef<HTMLFormElement>(null);
  const answered = draft !== initial;
  useEffect(() => {
    if (answered) questionForm.current?.scrollIntoView({ block: "nearest" });
  }, [draft, answered]);

  async function ensureConsent(): Promise<boolean> {
    if (granted) return true;
    if (!agreed) {
      setProblem(errorText(locale, "consent_required"));
      return false;
    }
    const result = await send("/api/consent", {});
    if (result.ok) setGranted(true);
    else setProblem(errorText(locale, result.code));
    return result.ok;
  }

  async function run(
    work: () => Promise<{ ok: true; data: Draft } | { ok: false; code: string }>,
  ) {
    setBusy(true);
    setProblem("");
    setVoiceProblem("");
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      setProblem(errorText(locale, result.code));
      if (result.code === "stale_question" || result.code === "not_in_progress")
        router.refresh();
      return false;
    }
    setDraft(result.data);
    setVoice("idle");
    return true;
  }

  async function start() {
    setProblem("");
    if (!(await ensureConsent())) return;
    await run(() =>
      send<Draft>("/api/intake", {
        description,
        locale,
        // The server asks what the booked doctor needs, or this type of doctor.
        appointmentId: appointment?.id,
        specialty: doctorType,
      }),
    );
  }

  async function reply(skip: boolean) {
    if (!draft) return;
    setProblem("");
    // A draft can be older than the current consent text, or the permission withdrawn.
    if (!(await ensureConsent())) return;
    const sent = await run(() =>
      send<Draft>(`/api/intake/${draft.submissionId}`, { text: answer, skip }),
    );
    if (sent) setAnswer("");
  }

  async function sendSaved() {
    if (!appointment || !saved) return;
    setBusy(true);
    setProblem("");
    // Permission may have been taken back since the answers were saved.
    if (!(await ensureConsent())) return setBusy(false);
    const result = await send(`/api/appointments/${appointment.id}/attach`, {
      submissionId: saved.submissionId,
    });
    if (result.ok) {
      // Stay busy until the page changes, so it cannot be sent twice.
      router.push(`/appointments/${appointment.id}`);
      return;
    }
    setBusy(false);
    setProblem(errorText(locale, result.code));
  }

  /** Records a clip and adds what was said to the box `write` belongs to. */
  async function dictate(write: Dispatch<SetStateAction<string>>) {
    if (voice === "recording") return recorder.current?.stop();
    setProblem("");
    setVoiceProblem("");
    // Set before the first wait, so a second press cannot start a second recording.
    setVoice("starting");
    if (!(await ensureConsent())) return setVoice("idle");
    let stream: MediaStream | undefined;
    const microphoneOff = () => stream?.getTracks().forEach((track) => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current) return microphoneOff();
      // Speech needs little: two minutes stays about 1 MB, well under the cap.
      const media = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
      const chunks: Blob[] = [];
      const limit = window.setTimeout(() => media.stop(), MAX_RECORDING_MS);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = async () => {
        window.clearTimeout(limit);
        microphoneOff();
        if (gone.current) return;
        setVoice("transcribing");
        const clip = new Blob(chunks, { type: media.mimeType });
        const result = await send<{ text: string }>(
          "/api/intake/transcribe",
          {
            // An unreadable clip is refused by the server like any other bad one.
            audio: await fileToBase64(clip).catch(() => ""),
            contentType: clip.type,
            locale,
          },
          "POST",
          // Missing before Safari 16 and Chrome 103: those wait without a limit.
          AbortSignal.timeout?.(MAX_TRANSCRIBE_MS),
        );
        if (!result.ok) {
          setVoice("idle");
          setVoiceProblem(errorText(locale, result.code));
          return;
        }
        write((before) => [before, result.data.text].filter(Boolean).join(" "));
        setVoice("check");
      };
      recorder.current = media;
      media.start();
      setVoice("recording");
    } catch {
      microphoneOff();
      setVoice("idle");
      setVoiceProblem(t("micUnavailable"));
    }
  }

  // Only a draft picked up from an earlier visit to the page, not one begun just now.
  const resumed = Boolean(
    draft && initial && draft.submissionId === initial.submissionId && initialStarted,
  );
  const emergency = draft?.redFlag?.severity === "emergency";
  const consentBox = !granted && (
    <label className="check consent">
      <input
        type="checkbox"
        checked={agreed}
        onChange={(event) => setAgreed(event.target.checked)}
      />
      <span>{t("consentLabel")}</span>
    </label>
  );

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
            {consentBox}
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

        {draft && (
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
            />
          </section>
        )}

        {!draft && (
          <>
            <Step number={1} title={t("ownWords")} aside={<Languages locale={locale} />}>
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
              <VoiceInput
                locale={locale}
                state={voice}
                disabled={busy}
                length={description.length}
                max={MAX_DESCRIPTION}
                problem={voiceProblem}
                onPress={() => dictate(setDescription)}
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
              {consentBox}
            </Step>
            <Step number={2} title={t("questionsTitle")}>
              <p className="subtle">{t("questionsWaiting")}</p>
            </Step>
            <Step number={3} title={t("summaryTitle")}>
              <p className="subtle">{t("summaryWaiting")}</p>
            </Step>
          </>
        )}

        {draft?.question && draft.progress && (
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
              <VoiceInput
                locale={locale}
                state={voice}
                disabled={busy}
                length={answer.length}
                max={MAX_ANSWER}
                problem={voiceProblem}
                onPress={() => dictate(setAnswer)}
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
            {consentBox}
          </Step>
        )}

        <div className="sheet-actions">
          <span>{t("notEmergencyService")}</span>
          {!draft ? (
            <button
              type="button"
              className="btn"
              disabled={busy || listening || !description.trim()}
              onClick={start}
            >
              {busy ? t("working") : t("continue")}
            </button>
          ) : (
            <span className="tools">
              <button
                type="button"
                className="btn outline"
                disabled={busy || listening}
                onClick={() => {
                  setDraft(null);
                  setAnswer("");
                  setVoice("idle");
                  setVoiceProblem("");
                }}
              >
                {t("startAgain")}
              </button>
              {draft.status === "ready" && (
                <Link
                  className="btn"
                  href={`/report/${draft.submissionId}${appointment ? `?appointment=${appointment.id}` : ""}`}
                >
                  {t("reviewDetails")}
                </Link>
              )}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** A text box with the round Voice button on its right, and what is happening now. */
function VoiceInput({
  locale,
  state,
  disabled,
  length,
  max,
  problem,
  onPress,
  children,
}: {
  locale: Locale;
  state: VoiceState;
  disabled: boolean;
  length: number;
  max: number;
  problem: string;
  onPress: () => void;
  children: ReactNode;
}) {
  const t = translator(locale);
  const recording = state === "recording";
  return (
    <>
      <div className="voice-box">
        {children}
        <button
          type="button"
          className={recording ? "btn voice-btn speaking" : "btn voice-btn"}
          aria-label={recording ? t("stopRecording") : t("dictate")}
          disabled={disabled || state === "starting" || state === "transcribing"}
          onClick={onPress}
        >
          <Icon name={recording ? "stop" : "mic"} />
        </button>
      </div>
      <span className="wordcount" dir="ltr">
        {length} / {max}
      </span>
      <p className="hint" role="status">
        {recording ? `${t("speakNow")} ${t("stopRecording")}` : ""}
        {state === "transcribing" ? t("transcribing") : ""}
        {state === "check" ? t("checkTranscript") : ""}
      </p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </>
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
