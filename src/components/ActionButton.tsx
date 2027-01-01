"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { LoadingBar } from "./Link";
import Modal from "./Modal";
import { send } from "./request";

/** A button that does one thing on the server, asking first when `ask` is set. */
export default function ActionButton({
  url,
  body = {},
  method = "POST",
  locale = "en",
  ask,
  noteLabel,
  className = "btn",
  label,
  disabled = false,
  onDone,
  children,
}: {
  url: string;
  body?: unknown;
  method?: "POST" | "DELETE";
  locale?: Locale;
  ask?: string;
  /** Adds an optional text box to the question, sent as `note`. Needs `ask`. */
  noteLabel?: string;
  className?: string;
  /** Read out in place of the text on the button, when that does not say what it is for. */
  label?: string;
  disabled?: boolean;
  /** For a page that keeps its own state: runs in place of loading the page again. */
  onDone?: () => void;
  children: ReactNode;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, startLoading] = useTransition();
  const [problem, setProblem] = useState("");
  const [note, setNote] = useState("");

  /** The button stays off until the page shows what was done. */
  const reload = () => startLoading(() => router.refresh());

  async function act() {
    setAsking(false);
    setBusy(true);
    setProblem("");
    const result = await send(
      url,
      noteLabel ? { ...(body as object), note } : body,
      method,
    );
    setBusy(false);
    if (!result.ok) {
      // The page shows an older report or doctor than the one saved: load that one to read.
      if (result.code === "report_changed" || result.code === "doctor_changed") {
        reload();
      }
      return setProblem(errorText(locale, result.code));
    }
    if (onDone) onDone();
    else reload();
  }

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        disabled={busy || loading || disabled}
        onClick={() => (ask ? setAsking(true) : act())}
      >
        {children}
      </button>
      {loading && <LoadingBar />}
      {problem && (
        <span className="error" role="alert">
          {problem}
        </span>
      )}
      {asking && (
        <Modal title={ask!} closeLabel={t("close")} onClose={() => setAsking(false)}>
          {noteLabel && (
            <label className="field">
              {noteLabel}
              <textarea
                maxLength={300}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
          )}
          <div className="tools end">
            <button
              type="button"
              className="btn outline"
              onClick={() => setAsking(false)}
            >
              {t("keep")}
            </button>
            <button type="button" className="btn danger" onClick={act}>
              {children}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
