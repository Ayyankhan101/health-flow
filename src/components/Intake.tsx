"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { errorText, LANGUAGE_NAMES, translator } from "@/i18n/app";
import { emergencyDialLinks } from "@/lib/emergency-numbers";
import type { Draft } from "@/lib/server/intake";
import {
  EMERGENCY_COPY,
  getSlot,
  LOCALES,
  URGENT_COPY,
  type Locale,
} from "@/packages/clinical-protocol";
import Icon from "./Icon";
import { fileToBase64, send } from "./request";

/** A voice clip stops itself after two minutes (FR-07). */
const MAX_RECORDING_MS = 120_000;

/** Describe, answer what is missing, then check the report. */
export default function Intake({
  locale,
  initial,
  consented,
  appointmentId,
}: {
  locale: Locale;
  initial: Draft | null;
  consented: boolean;
  /** The booked visit this description is for, when there is one. */
  appointmentId?: string;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [agreed, setAgreed] = useState(consented);
  const [description, setDescription] = useState(initial?.description ?? "");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [voice, setVoice] = useState<"idle" | "recording" | "transcribing" | "check">(
    "idle",
  );
  const recorder = useRef<MediaRecorder | null>(null);

  async function ensureConsent(): Promise<boolean> {
    if (consented) return true;
    if (!agreed) {
      setProblem(errorText(locale, "consent_required"));
      return false;
    }
    const result = await send("/api/consent", {});
    if (!result.ok) setProblem(errorText(locale, result.code));
    return result.ok;
  }

  async function run(
    work: () => Promise<{ ok: true; data: Draft } | { ok: false; code: string }>,
  ) {
    setBusy(true);
    setProblem("");
    const result = await work();
    setBusy(false);
    if (!result.ok) {
      setProblem(errorText(locale, result.code));
      if (result.code === "stale_question" || result.code === "not_in_progress")
        router.refresh();
      return false;
    }
    setDraft(result.data);
    return true;
  }

  async function start() {
    setProblem("");
    if (!(await ensureConsent())) return;
    await run(() => send<Draft>("/api/intake", { description, locale, appointmentId }));
  }

  async function reply(skip: boolean) {
    if (!draft) return;
    const sent = await run(() =>
      send<Draft>(`/api/intake/${draft.submissionId}`, { text: answer, skip }),
    );
    if (sent) setAnswer("");
  }

  async function dictate() {
    if (voice === "recording") return recorder.current?.stop();
    setProblem("");
    if (!(await ensureConsent())) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const limit = window.setTimeout(() => media.stop(), MAX_RECORDING_MS);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = async () => {
        window.clearTimeout(limit);
        stream.getTracks().forEach((track) => track.stop());
        setVoice("transcribing");
        const clip = new Blob(chunks, { type: media.mimeType });
        const result = await send<{ text: string }>("/api/intake/transcribe", {
          audio: await fileToBase64(clip),
          contentType: clip.type,
          locale,
        });
        if (!result.ok) {
          setVoice("idle");
          setProblem(errorText(locale, result.code));
          return;
        }
        setDescription((before) => [before, result.data.text].filter(Boolean).join(" "));
        setVoice("check");
      };
      recorder.current = media;
      media.start();
      setVoice("recording");
    } catch {
      setProblem(t("micUnavailable"));
    }
  }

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
        {problem && (
          <p className="error" role="alert">
            {problem}
          </p>
        )}

        <Step number={1} title={t("ownWords")} aside={<Languages locale={locale} />}>
          {draft ? (
            <p className="quote" dir="auto">
              {draft.description}
            </p>
          ) : (
            <>
              <textarea
                className="transcript"
                dir="auto"
                maxLength={3000}
                value={description}
                placeholder={t("describePlaceholder")}
                aria-label={t("ownWords")}
                onChange={(event) => setDescription(event.target.value)}
              />
              <div className="row dict-actions">
                <button
                  type="button"
                  className={voice === "recording" ? "btn speaking" : "btn alt"}
                  disabled={busy || voice === "transcribing"}
                  onClick={dictate}
                >
                  <Icon name="mic" />
                  {voice === "recording" ? t("stopRecording") : t("dictate")}
                </button>
                <span className="wordcount">{description.length} / 3000</span>
              </div>
              <p className="hint" role="status">
                {voice === "transcribing" ? t("transcribing") : ""}
                {voice === "check" ? t("checkTranscript") : ""}
              </p>
              {!consented && (
                <label className="check consent">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(event) => setAgreed(event.target.checked)}
                  />
                  <span>{t("consentLabel")}</span>
                </label>
              )}
            </>
          )}
        </Step>

        <Step number={2} title={t("keyExcerpts")}>
          <div className="excerpt-list">
            {draft?.excerpts.length ? (
              draft.excerpts.map((entry) => (
                <mark key={entry.slot}>
                  <span className="small">
                    {getSlot(entry.slot)?.label[locale] ?? entry.slot}:
                  </span>
                  <span className="excerpt" dir="auto">
                    {entry.quote}
                  </span>
                </mark>
              ))
            ) : (
              <p className="subtle">{t("nothingPickedYet")}</p>
            )}
          </div>
          {draft?.question && (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void reply(false);
              }}
            >
              <p className="hint">{t("followUpHint")}</p>
              <label className="field">
                {draft.question.text[locale]}
                <input
                  dir="auto"
                  maxLength={1000}
                  value={answer}
                  placeholder={t("answer")}
                  onChange={(event) => setAnswer(event.target.value)}
                />
              </label>
              <div className="tools">
                <button type="submit" className="btn" disabled={busy || !answer.trim()}>
                  {busy ? t("working") : t("send")}
                </button>
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy}
                  onClick={() => reply(true)}
                >
                  {t("skip")}
                </button>
              </div>
            </form>
          )}
        </Step>

        <Step number={3} title={t("expandedSummary")}>
          <p className="subtle">
            {draft?.status === "ready" ? t("reportLead") : t("summaryWaiting")}
          </p>
        </Step>

        <div className="sheet-actions">
          <span>{t("notEmergencyService")}</span>
          {!draft ? (
            <button
              type="button"
              className="btn"
              disabled={busy || !description.trim() || voice === "recording"}
              onClick={start}
            >
              {busy ? t("working") : t("continue")}
            </button>
          ) : (
            <span className="tools">
              <button
                type="button"
                className="btn outline"
                onClick={() => {
                  setDraft(null);
                  setVoice("idle");
                }}
              >
                {t("startAgain")}
              </button>
              {draft.status === "ready" && (
                <Link
                  className="btn"
                  href={`/report/${draft.submissionId}${appointmentId ? `?appointment=${appointmentId}` : ""}`}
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

function Step({
  number,
  title,
  aside,
  children,
}: {
  number: 1 | 2 | 3;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className={`step s${number}`}>
      <div className="step-head">
        <span className="index">{number}</span>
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
