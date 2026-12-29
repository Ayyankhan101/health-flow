"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { errorText, LANGUAGE_NAMES, translator } from "@/i18n/app";
import { withRecording } from "@/lib/voice-text";
import type { Locale } from "@/packages/clinical-protocol";
import Icon from "./Icon";
import { fileToBase64, send } from "./request";

/** A voice clip stops itself after two minutes (FR-07). */
const MAX_RECORDING_MS = 120_000;
/** The server gives up on a clip after 60 seconds; a lost connection never answers. */
const MAX_TRANSCRIBE_MS = 75_000;

type VoiceState = "idle" | "starting" | "recording" | "transcribing" | "check";

/** Changes the text in a box, given what is in it at that moment. */
type Write = (change: (before: string) => string) => void;

/**
 * The microphone of a page, for one open text box at a time. `allowed` makes sure the
 * patient has given permission before anything is recorded; `refused` hears why the
 * server did not take a recording.
 */
export function useVoice(
  locale: Locale,
  allowed: () => Promise<boolean>,
  refused: (code: string) => void,
) {
  const [state, setState] = useState<VoiceState>("idle");
  const [problem, setProblem] = useState("");
  // What the last recording put in the open box, so it can be recorded again.
  const [said, setSaid] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const gone = useRef(false);

  // Leaving the page turns the microphone off, and that clip is sent nowhere.
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  // Reset while the microphone was on: the page moved to another question. Nothing
  // would show that it still listens, so it stops and the clip is sent nowhere.
  useEffect(() => {
    if (state !== "idle") return;
    cancelled.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, [state]);

  /** Back to how a new, empty box finds it. */
  function reset() {
    setSaid("");
    setState("idle");
    setProblem("");
  }

  /**
   * Records a clip and puts what was said in the box `write` belongs to: at the
   * end, or in the place of `last`, the recording it corrects.
   */
  async function dictate(write: Write, last = "") {
    if (state === "recording") return recorder.current?.stop();
    setProblem("");
    // Set before the first wait, so a second press cannot start a second recording.
    setState("starting");
    cancelled.current = false;
    if (!(await allowed())) return setState("idle");
    let stream: MediaStream | undefined;
    const microphoneOff = () => stream?.getTracks().forEach((track) => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (gone.current || cancelled.current) return microphoneOff();
      // Speech needs little: two minutes stays about 1 MB, well under the cap.
      const media = new MediaRecorder(stream, { audioBitsPerSecond: 64_000 });
      const chunks: Blob[] = [];
      const limit = window.setTimeout(() => media.stop(), MAX_RECORDING_MS);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = async () => {
        window.clearTimeout(limit);
        microphoneOff();
        if (gone.current) return;
        // The clip is sent nowhere, and the box stays as it was.
        if (cancelled.current) return setState("idle");
        setState("transcribing");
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
        if (cancelled.current) return;
        if (!result.ok) {
          setState("idle");
          refused(result.code);
          setProblem(errorText(locale, result.code));
          return;
        }
        write((before) => withRecording(before, result.data.text, last));
        setSaid(result.data.text);
        setState("check");
      };
      recorder.current = media;
      media.start();
      setState("recording");
    } catch {
      microphoneOff();
      setState("idle");
      setProblem(translator(locale)("micUnavailable"));
    }
  }

  function cancel() {
    if (recorder.current?.state !== "recording") return;
    cancelled.current = true;
    recorder.current.stop();
  }

  return {
    /** Moving on now would lose the words still being spoken or written out. */
    listening: state !== "idle" && state !== "check",
    reset,
    clearProblem: () => setProblem(""),
    /** What `VoiceInput` needs for the box that holds `value`. */
    boxFor: (value: string, write: Write) => ({
      locale,
      state,
      length: value.length,
      problem,
      onPress: () => dictate(write),
      onCancel: cancel,
      // Edited since: the new recording could not find its place, and would be added.
      onAgain: said && value.includes(said) ? () => dictate(write, said) : undefined,
      onClear: () => {
        write(() => "");
        reset();
      },
    }),
  };
}

/** A text box with the round Voice button on its right, and what is happening now. */
export default function VoiceInput({
  locale,
  state,
  disabled,
  length,
  max,
  problem,
  onPress,
  onCancel,
  onAgain,
  onClear,
  children,
}: ReturnType<ReturnType<typeof useVoice>["boxFor"]> & {
  disabled: boolean;
  max: number;
  children: ReactNode;
}) {
  const t = translator(locale);
  const recording = state === "recording";
  const waiting = disabled || state === "starting" || state === "transcribing";
  return (
    <>
      <div className="voice-box">
        {children}
        <button
          type="button"
          className={recording ? "btn voice-btn speaking" : "btn voice-btn"}
          aria-label={recording ? t("stopRecording") : t("dictate")}
          disabled={waiting}
          onClick={onPress}
        >
          <Icon name={recording ? "stop" : "mic"} />
        </button>
      </div>
      <div className="voice-tools">
        <span className="wordcount" dir="ltr">
          {length} / {max}
        </span>
        <span className="hint">
          {t("listeningIn").replace("{language}", LANGUAGE_NAMES[locale])}
        </span>
        {recording && (
          <button type="button" className="btn outline" onClick={onCancel}>
            {t("cancelRecording")}
          </button>
        )}
        {/* Only while the last recording can still be told apart from the rest. */}
        {!recording && onAgain && (
          <button
            type="button"
            className="btn outline"
            disabled={waiting}
            onClick={onAgain}
          >
            {t("recordAgain")}
          </button>
        )}
        {!recording && length > 0 && (
          <button
            type="button"
            className="btn outline"
            disabled={waiting}
            onClick={onClear}
          >
            {t("clearText")}
          </button>
        )}
      </div>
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
