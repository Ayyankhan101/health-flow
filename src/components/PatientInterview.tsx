"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LOCALES, isRtl, type Locale } from "@/packages/clinical-protocol";
import type {
  EscalationPayload,
  InterviewViewData,
  QuestionPayload,
} from "@/lib/interview-types";
import { initialInterviewPhase, type InterviewPhase } from "@/lib/interview-phase";
import { interpolate, patientCopy } from "@/i18n/patient";
import PatientIntro from "./PatientIntro";
import EmergencyNumbers from "./EmergencyNumbers";
import CallClinic from "./CallClinic";
import { Alert, Wordmark } from "@/components/ui";

interface Props {
  token: string;
  view: InterviewViewData;
  /** Set only when a patient session owns this interview: the way back. */
  dashboardPath?: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export default function PatientInterview({ token, view, dashboardPath }: Props) {
  const retention = view.retention;
  const [locale, setLocale] = useState<Locale>(view.locale);
  const copy = patientCopy(locale);
  const dir = isRtl(locale) ? "rtl" : "ltr";

  const [phase, setPhase] = useState<InterviewPhase>(() => initialInterviewPhase(view));
  const [question, setQuestion] = useState<QuestionPayload | null>(view.question);
  const [progress, setProgress] = useState(view.progress);
  const [canGoBack, setCanGoBack] = useState(view.canGoBack);
  const [escalation, setEscalation] = useState<EscalationPayload | null>(view.escalation);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  // The answer just sent, shown while the server works so the patient sees it
  // landed. Never used to predict the next question: that stays server-side.
  const [pendingAnswer, setPendingAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readAloud, setReadAloud] = useState(true);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [voiceBlocked, setVoiceBlocked] = useState(!view.voiceEnabled);
  const [voiceMode, setVoiceMode] = useState(false);
  // Multilingual voice plan: the local sidecar takes a recorded clip and
  // detects eng / urd / pus itself; ElevenLabs keeps the live path.
  const clipMode = view.voiceInputMode === "clip";
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [typingOpenFor, setTypingOpenFor] = useState<string | null>(null);
  const [confirmingStop, setConfirmingStop] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const questionIdRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spokenForRef = useRef<string | null>(null);

  const speak = useCallback(
    async (text: string, key: string) => {
      if (!readAloud || voiceBlocked || spokenForRef.current === key) return;
      spokenForRef.current = key;
      try {
        const response = await fetch(`/api/interview/${token}/tts`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text }),
        });
        if (!response.ok) return;
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        audioRef.current?.pause();
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => URL.revokeObjectURL(url);
        await audio.play().catch(() => undefined);
      } catch {
        /* speech is optional; text is always shown */
      }
    },
    [readAloud, token, voiceBlocked],
  );

  useEffect(() => {
    if (phase !== "interview" || !question) return;
    void speak(question.text, question.id);
  }, [phase, question, speak]);

  useEffect(() => {
  }, [question?.id]);

  const cleanupVoice = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      if (recorder.state === "recording") recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
    }
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void audioContextRef.current?.close().catch(() => undefined);
    audioContextRef.current = null;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.close();
    }
    wsRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => () => cleanupVoice(), [cleanupVoice]);

  const stopListening = useCallback(() => {
    const socket = wsRef.current;
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          message_type: "input_audio_chunk",
          audio_base_64: "",
          commit: true,
          sample_rate: 16000,
        }),
      );
      window.setTimeout(() => cleanupVoice(), 700);
    } else {
      cleanupVoice();
    }
  }, [cleanupVoice]);

  const startListening = useCallback(async () => {
    setError(null);

    try {
      const sessionResponse = await fetch(`/api/interview/${token}/speech-token`, {
        method: "POST",
      });
      const session = (await sessionResponse.json()) as { url: string | null };
      if (!session.url) {
        setVoiceBlocked(true);
        setError(copy.voiceUnavailable);
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;

      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const socket = new WebSocket(session.url);
      wsRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as {
            message_type?: string;
            text?: string;
          };
          if (message.message_type === "partial_transcript" && message.text) {
            setInterim(message.text);
          }
          if (message.message_type === "committed_transcript" && message.text) {
            setInterim("");
            setAnswer((previous) =>
              previous ? `${previous} ${message.text}` : message.text!,
            );
          }
        } catch {
          /* ignore malformed frames */
        }
      };

      socket.onerror = () => {
        setError(copy.voiceUnavailable);
        cleanupVoice();
      };

      socket.onopen = () => {
        processor.onaudioprocess = (audioEvent) => {
          if (socket.readyState !== WebSocket.OPEN) return;
          const input = audioEvent.inputBuffer.getChannelData(0);
          const pcm = new Int16Array(input.length);
          for (let index = 0; index < input.length; index += 1) {
            const sample = Math.max(-1, Math.min(1, input[index]));
            pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
          }
          socket.send(
            JSON.stringify({
              message_type: "input_audio_chunk",
              audio_base_64: toBase64(new Uint8Array(pcm.buffer)),
              commit: false,
              sample_rate: 16000,
            }),
          );
        };
        source.connect(processor);
        processor.connect(audioContext.destination);
      };

      setListening(true);
    } catch {
      setError(copy.voiceUnavailable);
      cleanupVoice();
    }
  }, [cleanupVoice, copy.voiceUnavailable, token]);

  const transcribeClip = useCallback(
    async (blob: Blob) => {
      setTranscribing(true);
      setError(null);
      try {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const response = await fetch(`/api/interview/${token}/transcribe`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            audio: toBase64(bytes),
            contentType: blob.type || "audio/webm",
          }),
        });
        const data = (await response.json()) as {
          languageCode?: string;
          text?: string;
          error?: string;
        };
        if (!response.ok || typeof data.text !== "string") {
          setError(
            data.error === "voice_unavailable"
              ? copy.voiceUnavailable
              : copy.voiceTranscribeFailed,
          );
          return;
        }
        setAnswer((previous) => (previous ? `${previous} ${data.text}` : data.text!));
      } catch {
        setError(copy.voiceTranscribeFailed);
      } finally {
        setTranscribing(false);
      }
    },
    [token, copy.voiceUnavailable, copy.voiceTranscribeFailed],
  );

  const toggleClipRecording = useCallback(async () => {
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (recorderRef.current === recorder) recorderRef.current = null;
        setRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 0) void transcribeClip(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      // The plan expects 5–30 second clips; never record past 30.
      window.setTimeout(() => {
        if (recorderRef.current === recorder && recorder.state === "recording") {
          recorder.stop();
        }
      }, 30_000);
    } catch {
      setError(copy.voiceUnavailable);
    }
  }, [recording, transcribeClip, copy.voiceUnavailable]);

  const toggleVoice = useCallback(() => {
    if (clipMode) {
      void toggleClipRecording();
      return;
    }
    if (listening) stopListening();
    else void startListening();
  }, [clipMode, toggleClipRecording, listening, stopListening, startListening]);

  // Track the visible question so a re-ask can be told from a new question.
  useEffect(() => {
    questionIdRef.current = question?.id ?? null;
  }, [question]);

  const mapError = useCallback(
    (code: string | undefined) => {
      if (code === "rate_limited") return copy.errorRate;
      if (code === "empty") return copy.errorEmpty;
      if (code === "expired") return copy.expiredBody;
      return copy.errorGeneric;
    },
    [copy],
  );

  const postTurn = useCallback(
    async (payload: { text?: string; intent?: "skip" | "stop" }, typed = false) => {
      const sent = payload.intent ? "" : (payload.text?.trim() ?? "");
      setBusy(true);
      setError(null);
      setNotice(null);
      if (sent) {
        setPendingAnswer(sent);
        // Clear the box at once; a failed turn puts the words back below.
        if (typed) setAnswer("");
      }
      const restoreTyped = () => {
        if (typed && sent) setAnswer((current) => current || sent);
      };
      try {
        const response = await fetch(`/api/interview/${token}/turn`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = (await response.json()) as {
          error?: string;
          view?: InterviewViewData;
        };

        if (!response.ok || !data.view) {
          // The interview is already over (double submit, another tab):
          // close it instead of looping "Something went wrong".
          if (data.error === "completed") {
            setQuestion(null);
            setPhase("closed");
            return;
          }
          restoreTyped();
          setError(mapError(data.error));
          return;
        }

        const next = data.view;
        setAnswer("");
        setInterim("");
        setProgress(next.progress);
        setCanGoBack(next.canGoBack);

        if (next.escalation) {
          setEscalation(next.escalation);
          setPhase("escalation");
          return;
        }
        if (next.completed) {
          setQuestion(null);
          setPhase(next.status === "abandoned" ? "closed" : "completed");
          return;
        }

        // The engine serves the same question again when it could not record
        // the answer. Say so, instead of silently emptying the box.
        const reasked =
          !payload.intent &&
          Boolean(payload.text?.trim()) &&
          next.question?.id === questionIdRef.current;
        setNotice(reasked ? copy.retryHint : null);
        setQuestion(next.question);
      } catch {
        restoreTyped();
        setError(copy.errorGeneric);
      } finally {
        setPendingAnswer(null);
        setBusy(false);
      }
    },
    [copy.errorGeneric, copy.retryHint, mapError, token],
  );

  // Re-open the previous question. The server needs to know which question is
  // on screen, so a double tap cannot step back twice.
  const goBackOne = useCallback(async () => {
    const shown = questionIdRef.current;
    if (!shown) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/interview/${token}/back`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ fromQuestionId: shown }),
      });
      const data = (await response.json()) as {
        error?: string;
        view?: InterviewViewData;
      };
      if (!response.ok || !data.view) {
        if (data.error === "completed") {
          setQuestion(null);
          setPhase("closed");
          return;
        }
        setError(mapError(data.error));
        return;
      }
      setAnswer("");
      setInterim("");
      setProgress(data.view.progress);
      setCanGoBack(data.view.canGoBack);
      setQuestion(data.view.question);
    } catch {
      setError(copy.errorGeneric);
    } finally {
      setBusy(false);
    }
  }, [copy.errorGeneric, mapError, token]);

  const startConsent = useCallback(
    async (mode: "voice" | "text") => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/interview/${token}/consent`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ locale }),
        });
        const data = (await response.json()) as {
          error?: string;
          view?: InterviewViewData;
        } & Partial<InterviewViewData>;

        if (!response.ok) {
          setError(mapError(data.error));
          return;
        }

        const next = (data.view ?? data) as InterviewViewData;
        setQuestion(next.question);
        setProgress(next.progress);
        setCanGoBack(next.canGoBack);
        const useVoice = mode === "voice" && !voiceBlocked;
        setVoiceMode(useVoice);
        setPhase("interview");
        // Consent is recorded first — the microphone only opens after the
        // server has the consent row (ADR 0003: never before consent).
        // The clip path waits for the patient's tap instead of streaming.
        if (useVoice && !clipMode) await startListening();
      } catch {
        setError(copy.errorGeneric);
      } finally {
        setBusy(false);
      }
    },
    [clipMode, copy.errorGeneric, locale, mapError, startListening, token, voiceBlocked],
  );

  // An in-page confirm, in the patient's language: the browser's own dialog
  // is not translated and its buttons are small and easy to misread.
  const stopInterview = useCallback(() => {
    setConfirmingStop(false);
    void postTurn({ text: "", intent: "stop" });
  }, [postTurn]);

  // Yes/No and scale questions are answered by tapping; the typing box is
  // one extra thing to read, so it stays folded away until it is asked for.
  const choiceOnly = Boolean(
    question &&
    ((question.choices && question.choices.length > 0) || question.kind === "scale"),
  );
  const typingOpen = Boolean(question && typingOpenFor === question.id);

  const header = (
    <header className="flex items-center justify-between gap-4 px-5 pt-6 sm:px-8">
      <Wordmark />
      <span className="rounded-full border border-stone-200 dark:border-stone-700 bg-white/80 dark:bg-stone-800/80 px-3 py-1 text-xs text-stone-500 dark:text-stone-400">
        {view.clinicName}
      </span>
    </header>
  );

  return (
    <div lang={copy.htmlLang} dir={dir} className="flex min-h-dvh flex-col">
      {header}

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-8 sm:px-8 lg:max-w-3xl">
        {phase === "consent" ? (
          <section className="hf-card p-6 sm:p-8" aria-labelledby="consent-title">
            <h1
              id="consent-title"
              className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100"
            >
              {copy.consentTitle}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {copy.consentIntro}
            </p>

            <div className="mt-6">
              <p className="hf-label">{copy.chooseLanguage}</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {LOCALES.map((entry) => {
                  const entryCopy = patientCopy(entry);
                  return (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setLocale(entry)}
                      aria-pressed={locale === entry}
                      className={[
                        "hf-btn justify-center gap-2 border text-center leading-snug",
                        locale === entry
                          ? "border-teal-700 dark:border-teal-600 bg-teal-50 dark:bg-teal-950 text-teal-900 dark:text-teal-200"
                          : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-50 dark:hover:bg-stone-900",
                      ].join(" ")}
                      lang={entryCopy.htmlLang}
                    >
                      {entryCopy.languageName}
                      {locale === entry ? <span aria-hidden>✓</span> : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-6 text-base font-medium leading-relaxed text-stone-800 dark:text-stone-200">
              {copy.consentCheckbox}
            </p>

            <details className="mt-4 rounded-2xl bg-stone-50 dark:bg-stone-900 p-4">
              <summary className="min-h-10 cursor-pointer text-base text-stone-700 dark:text-stone-300">
                {copy.consentDetails}
              </summary>
              <ul className="mt-3 space-y-3">
                {copy.consentPoints.map((point) => (
                  <li
                    key={point}
                    className="flex gap-3 text-sm leading-relaxed text-stone-700 dark:text-stone-300"
                  >
                    <span
                      aria-hidden
                      className="mt-1 size-1.5 shrink-0 rounded-full bg-teal-700"
                    />
                    {point}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
                {interpolate(copy.consentPrivacy, {
                  audioDays: retention.audioDays,
                  transcriptDays: retention.transcriptDays,
                })}
              </p>
            </details>

            {error ? <Alert className="mt-4">{error}</Alert> : null}

            {!voiceBlocked ? (
              <button
                type="button"
                onClick={() => void startConsent("voice")}
                disabled={busy}
                className="hf-btn hf-btn-primary mt-6 hf-btn-block"
              >
                {busy ? "…" : `🎙 ${copy.agreeSpeak}`}
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => void startConsent("text")}
              disabled={busy}
              aria-busy={busy}
              className={[
                "hf-btn mt-3 hf-btn-block",
                voiceBlocked ? "hf-btn-primary mt-6" : "",
              ].join(" ")}
            >
              {busy ? "…" : copy.agreeStart}
            </button>

            <PatientIntro copy={copy} />
          </section>
        ) : null}

        {phase === "interview" && question ? (
          <section className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-3">
              <p className="text-lg font-semibold text-stone-700 dark:text-stone-200">
                {interpolate(copy.questionOf, {
                  current: Math.min(progress.answered + 1, progress.total),
                  total: progress.total,
                })}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setReadAloud((previous) => !previous);
                    spokenForRef.current = null;
                  }}
                  className="min-h-12 rounded-full border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-4 text-sm text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-900"
                  aria-pressed={readAloud}
                >
                  {readAloud ? `🔊 ${copy.readAloud}` : `🔇 ${copy.mute}`}
                </button>
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.answered}
              className="mt-3 h-3 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
            >
              <div
                className="h-full rounded-full bg-teal-700 transition-all duration-500 ease-out dark:bg-teal-400"
                style={{
                  width: `${progress.total === 0 ? 0 : Math.round((progress.answered / progress.total) * 100)}%`,
                }}
              />
            </div>

            <div key={question.id} className="hf-card hf-glide mt-6 p-6 sm:p-8">
              <h1 className="text-2xl leading-snug font-semibold tracking-tight text-stone-900 dark:text-stone-100 sm:text-3xl">
                {question.text}
              </h1>
              {question.helper ? (
                <p className="mt-3 text-sm leading-relaxed text-stone-500 dark:text-stone-400">
                  {question.helper}
                </p>
              ) : null}

              <div className="mt-6">
                {question.choices && question.choices.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {question.choices.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        disabled={busy}
                        onClick={() => void postTurn({ text: choice.label })}
                        className="hf-btn hf-btn-ghost min-h-14 justify-start text-start lg:text-base"
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {question.kind === "scale" ? (
                  <div>
                    <div className="grid grid-cols-6 gap-2 sm:grid-cols-11">
                      {Array.from({ length: 11 }, (_, value) => (
                        <button
                          key={value}
                          type="button"
                          disabled={busy}
                          onClick={() => void postTurn({ text: String(value) })}
                          className={[
                            "rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 py-3 text-sm font-medium text-stone-700 dark:text-stone-300",
                            "hover:border-teal-700 dark:hover:border-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950 hover:text-teal-900 dark:hover:text-teal-200",
                            "disabled:opacity-50",
                          ].join(" ")}
                        >
                          {value}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>0</span>
                      <span>10</span>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4">
                  {voiceMode && !voiceBlocked ? (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      disabled={busy || transcribing}
                      aria-pressed={listening || recording}
                      className={[
                        "mb-3 w-full rounded-2xl border px-4 py-6 text-base font-medium",
                        listening || recording
                          ? "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400"
                          : "border-teal-700 dark:border-teal-600 bg-teal-50 dark:bg-teal-950 text-teal-900 dark:text-teal-200 hover:bg-teal-100 dark:hover:bg-teal-900",
                      ].join(" ")}
                    >
                      {recording
                        ? `● ${copy.listening}`
                        : transcribing
                          ? copy.voiceTranscribing
                          : listening
                            ? `● ${copy.listening}`
                            : `🎙 ${copy.tapToAnswer}`}
                    </button>
                  ) : null}

                  {interim ? (
                    <p
                      className="mb-2 text-sm text-stone-600 dark:text-stone-400"
                      aria-live="polite"
                    >
                      {interim}
                    </p>
                  ) : null}
                  {transcribing ? (
                    <p
                      className="mb-2 text-xs text-stone-600 dark:text-stone-400"
                      aria-live="polite"
                    >
                      {copy.voiceTranscribing}
                    </p>
                  ) : null}
                  {choiceOnly && !typingOpen ? (
                    <button
                      type="button"
                      onClick={() => setTypingOpenFor(question.id)}
                      className="min-h-12 text-base text-teal-800 dark:text-teal-300 underline underline-offset-4"
                    >
                      {copy.answerOther}
                    </button>
                  ) : (
                    <>
                      <label className="hf-label" htmlFor="answer">
                        {copy.typeInstead}
                      </label>
                      <textarea
                        id="answer"
                        value={answer}
                        onChange={(event) => setAnswer(event.target.value)}
                        placeholder={copy.typePlaceholder}
                        rows={3}
                        onKeyDown={(event) => {
                          if (
                            event.key === "Enter" &&
                            (event.ctrlKey || event.metaKey) &&
                            !busy &&
                            answer.trim().length > 0
                          ) {
                            event.preventDefault();
                            void postTurn({ text: answer }, true);
                          }
                        }}
                        className="hf-field mt-2 resize-none"
                      />
                    </>
                  )}
                </div>

                {busy && pendingAnswer ? (
                  <div className="mt-3" role="status" aria-live="polite">
                    <p className="rounded-panel bg-teal-50 px-4 py-3 text-sm text-teal-900 dark:bg-teal-950 dark:text-teal-200">
                      {pendingAnswer}
                    </p>
                    <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
                      {copy.sendingNext}
                    </p>
                  </div>
                ) : null}
                {error ? <Alert className="mt-3">{error}</Alert> : null}
                {notice && !error ? (
                  <p
                    role="status"
                    className="mt-3 rounded-panel bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
                  >
                    {notice}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {!choiceOnly || typingOpen ? (
                    <button
                      type="button"
                      onClick={() => void postTurn({ text: answer }, true)}
                      disabled={busy || answer.trim().length === 0}
                      aria-busy={busy}
                      className="hf-btn hf-btn-primary"
                    >
                      {copy.send}
                    </button>
                  ) : null}

                  {!voiceBlocked && !voiceMode ? (
                    <button
                      type="button"
                      onClick={toggleVoice}
                      disabled={transcribing}
                      className={[
                        "hf-btn",
                        listening || recording
                          ? "border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400"
                          : "hf-btn-ghost",
                      ].join(" ")}
                      aria-pressed={listening || recording}
                    >
                      {recording
                        ? `● ${copy.listening}`
                        : transcribing
                          ? copy.voiceTranscribing
                          : listening
                            ? `● ${copy.listening}`
                            : `🎙 ${copy.speak}`}
                    </button>
                  ) : null}

                  {canGoBack ? (
                    <button
                      type="button"
                      onClick={() => void goBackOne()}
                      disabled={busy}
                      className="min-h-12 px-3 text-base text-stone-600 dark:text-stone-300 underline decoration-stone-300 underline-offset-4 hover:text-stone-800 dark:hover:text-stone-100"
                    >
                      {copy.back}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => void postTurn({ text: "", intent: "skip" })}
                    disabled={busy}
                    className="ms-auto min-h-12 px-3 text-base text-stone-600 dark:text-stone-300 underline decoration-stone-300 underline-offset-4 hover:text-stone-800 dark:hover:text-stone-100"
                  >
                    {copy.skip}
                  </button>
                </div>

                {voiceBlocked ? (
                  <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
                    {copy.voiceUnavailable}
                  </p>
                ) : null}

                <div className="mt-6 border-t border-stone-100 dark:border-stone-800 pt-4 text-center">
                  {confirmingStop ? (
                    <div role="alertdialog" aria-label={copy.stop} className="text-start">
                      <p className="text-base leading-relaxed text-stone-800 dark:text-stone-200">
                        {copy.stopBody}
                      </p>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingStop(false)}
                          className="hf-btn hf-btn-primary hf-btn-block"
                        >
                          {copy.stopNo}
                        </button>
                        <button
                          type="button"
                          onClick={stopInterview}
                          disabled={busy}
                          className="hf-btn hf-btn-ghost hf-btn-block"
                        >
                          {copy.stopYes}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingStop(true)}
                      disabled={busy}
                      className="min-h-12 px-4 text-base text-stone-600 dark:text-stone-300 underline decoration-stone-300 underline-offset-4 hover:text-stone-800 dark:hover:text-stone-100"
                    >
                      {copy.stop}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {phase === "escalation" && escalation ? (
          <section
            className="hf-card border-red-200 dark:border-red-900 p-6 sm:p-8"
            role="alert"
          >
            <p className="hf-label text-red-600 dark:text-red-400">
              {escalation.severity === "emergency"
                ? copy.emergencyLabel
                : copy.urgentLabel}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-red-800 dark:text-red-400">
              {escalation.title}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-stone-700 dark:text-stone-300">
              {escalation.body}
            </p>
            {escalation.instruction ? (
              <p className="mt-3 text-base font-medium text-stone-900 dark:text-stone-100">
                {escalation.instruction}
              </p>
            ) : null}

            {escalation.numbers ? (
              <EmergencyNumbers
                numbers={escalation.numbers}
                callLabel={copy.emergencyCall}
              />
            ) : null}

            {dashboardPath ? (
              <p className="mt-6 text-center">
                <a
                  href={dashboardPath}
                  className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
                >
                  {copy.backToDashboard}
                </a>
              </p>
            ) : null}
          </section>
        ) : null}

        {phase === "completed" ? (
          <section className="hf-card hf-rise p-6 sm:p-8">
            <div className="grid size-12 place-items-center rounded-2xl bg-teal-50 dark:bg-teal-950 text-2xl text-teal-800 dark:text-teal-300">
              ✓
            </div>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {copy.completedTitle}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {interpolate(copy.completedBody, {
                doctor: view.doctorName,
                clinic: view.clinicName,
              })}
            </p>
            <CallClinic phone={view.clinicPhone} label={copy.callClinic} />
            <p className="mt-6 text-sm text-stone-500 dark:text-stone-400">
              {copy.privacyNote}
            </p>
            {dashboardPath ? (
              <p className="mt-6 text-center">
                <a
                  href={dashboardPath}
                  className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
                >
                  {copy.backToDashboard}
                </a>
              </p>
            ) : null}
          </section>
        ) : null}

        {phase === "closed" ? (
          <section className="hf-card p-6 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {copy.closedTitle}
            </h1>
            <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {copy.closedBody}
            </p>
            <CallClinic phone={view.clinicPhone} label={copy.callClinic} />
            {dashboardPath ? (
              <p className="mt-6 text-center">
                <a
                  href={dashboardPath}
                  className="text-sm font-semibold text-teal-700 hover:underline dark:text-teal-300"
                >
                  {copy.backToDashboard}
                </a>
              </p>
            ) : null}
          </section>
        ) : null}

        <footer className="mt-auto pt-8 pb-2 text-center text-xs text-stone-600 dark:text-stone-400">
          <p>{copy.footer}</p>
          <p className="mt-1">{copy.privacyNote}</p>
        </footer>
      </main>
    </div>
  );
}
