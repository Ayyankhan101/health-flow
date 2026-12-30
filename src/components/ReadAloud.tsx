"use client";

import { useEffect, useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import Icon from "./Icon";
import { QuestionPlayer } from "./question-player";

/** Remembered on this phone, for every question after it. */
const SETTING = "healthflow.read-questions";

/** The open question of a draft, for `useReadAloud`. */
export interface OpenQuestion {
  draft: string;
  id: string;
  /** Asked once more: it is read again, although it is the same one. */
  again: boolean;
}

/**
 * Reads each new question out loud. `recording` is true while the microphone is in
 * use, so that a recording never holds this voice; `giveWay` is for just before it.
 * `takesOver` hears why "Listen" failed, and says whether the page deals with it.
 */
export function useReadAloud(
  locale: Locale,
  available: boolean,
  question: OpenQuestion | null,
  recording: boolean,
  takesOver: (code: string) => boolean = () => false,
) {
  const [player] = useState(() => new QuestionPlayer());
  // Null until the browser has said what was chosen on this phone.
  const [on, setOn] = useState<boolean | null>(null);
  const [problem, setProblem] = useState("");

  const asked = new URLSearchParams({ locale });
  if (question) {
    asked.set("draft", question.draft);
    asked.set("question", question.id);
  }
  const address = `/api/intake/speech?${asked}`;
  const again = question?.again ?? false;

  useEffect(() => {
    if (!available) return;
    try {
      setOn(localStorage.getItem(SETTING) !== "off");
    } catch {
      setOn(true);
    }
    const prepare = () => player.prepare();
    document.addEventListener("click", prepare, true);
    return () => {
      document.removeEventListener("click", prepare, true);
      player.leave();
    };
  }, [available, player]);

  const opening = !question;
  useEffect(() => {
    setProblem("");
    // `recording` is read, not waited for: the end of one must not start the voice.
    if (on && !opening && !recording) void player.play(address);
    return () => player.stop();
  }, [address, again, on, opening, player]);

  return {
    // Without a voice nothing would put the sound of the phone back afterwards.
    giveWay: () => {
      if (available) player.giveWay();
    },
    stop: () => player.stop(),
    /** What `ReadAloud` needs, or null when there is no voice service. */
    controls: available
      ? {
          locale,
          on: on !== false,
          problem,
          onListen: async () => {
            setProblem("");
            const code = await player.play(address);
            if (code && !takesOver(code)) setProblem(errorText(locale, code));
          },
          onSwitch: (next: boolean) => {
            setOn(next);
            try {
              localStorage.setItem(SETTING, next ? "on" : "off");
            } catch {
              // Kept for this visit only.
            }
          },
        }
      : null,
  };
}

/** Whether questions are read by themselves, and "Listen" on the right, above the microphone. */
export default function ReadAloud({
  controls,
  disabled,
}: {
  controls: ReturnType<typeof useReadAloud>["controls"];
  disabled: boolean;
}) {
  if (!controls) return null;
  const t = translator(controls.locale);
  return (
    <>
      <div className="read-aloud">
        <label className="check">
          <input
            type="checkbox"
            checked={controls.on}
            disabled={disabled}
            onChange={(event) => controls.onSwitch(event.target.checked)}
          />
          <span>{t("readQuestionsAloud")}</span>
        </label>
        <button
          type="button"
          className="listen"
          disabled={disabled}
          onClick={controls.onListen}
        >
          {t("listen")}{" "}
          <span className="btn voice-btn">
            <Icon name="sound" />
          </span>
        </button>
      </div>
      {controls.problem && (
        <p className="error" role="alert">
          {controls.problem}
        </p>
      )}
    </>
  );
}
