"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { errorText, translator } from "@/i18n/app";
import { lineLabel } from "@/lib/draft-blocks";
import type { ReportContent } from "@/lib/server/reports";
import { LoadingBar } from "./Link";
import { send } from "./request";

const t = translator("en");

/**
 * The review of a report, with its lines to correct in a closed section. Each changed
 * line needs a reason, and only those are sent. It is one form: a doctor who writes a
 * correction and then marks the report as reviewed must not leave the correction behind.
 */
export default function ReportForm({
  content,
  saveUrl,
  reviewed,
  version,
}: {
  content: ReportContent;
  saveUrl: string;
  reviewed: boolean;
  /** The report version on screen. A newer one replaces the lines that it changed. */
  version: number;
}) {
  const router = useRouter();
  const fromContent = () =>
    Object.fromEntries(content.items.map((item) => [item.slot, item.value ?? ""]));
  const [values, setValues] = useState<Record<string, string>>(fromContent);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [loading, startLoading] = useTransition();
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);
  const [shown, setShown] = useState({ version, lines: fromContent() });
  if (version !== shown.version) {
    const lines = fromContent();
    // What is being written stays, except on a line that was itself changed.
    const kept = (from: Record<string, string>) =>
      Object.fromEntries(
        Object.entries(from).filter(([slot]) => lines[slot] === shown.lines[slot]),
      );
    setShown({ version, lines });
    setValues({ ...lines, ...kept(values) });
    setReasons(kept(reasons));
  }

  const changed = content.items
    .filter((item) => (values[item.slot] ?? "").trim() !== (item.value ?? ""))
    .map((item) => [item.slot, values[item.slot]]);
  /** The buttons stay off until the page shows what was saved. */
  const busy = sending || loading;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setProblem("");
    const result = await send(saveUrl, {
      edits: Object.fromEntries(changed),
      reasons,
      version,
    });
    setSending(false);
    if (result.ok) setSaved(true);
    else setProblem(errorText("en", result.code));
    if (result.ok || result.code === "report_changed") {
      startLoading(() => router.refresh());
    }
  }

  return (
    <form
      className="stack"
      onSubmit={submit}
      // The browser points at the reason that is missing, which a closed section hides.
      onInvalidCapture={(event) => {
        const section = (event.target as HTMLElement).closest("details");
        if (section) section.open = true;
      }}
    >
      {!reviewed && (
        <div className="tools">
          <button type="submit" className="btn" disabled={busy}>
            Mark as reviewed
          </button>
        </div>
      )}
      {loading && <LoadingBar />}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {saved && (
        <p className="success" role="status">
          Report reviewed.
        </p>
      )}
      <details>
        <summary>Correct a line</summary>
        <div className="stack">
          {content.items.map((item) => {
            const value = values[item.slot] ?? "";
            const edited = value !== (item.value ?? "");
            const corrected = value.trim() !== (item.value ?? "");
            return (
              <div key={item.slot} className="line-item">
                <label className="field">
                  <span className="row">
                    {lineLabel(content, item.slot, "en")}
                    {!value && (
                      <span className="tag off">
                        {item.asked === false ? "Not asked" : t("missing")}
                      </span>
                    )}
                    {item.value && !item.verified && !edited && (
                      <span className="tag pending">{t("notSure")}</span>
                    )}
                  </span>
                  <textarea
                    rows={2}
                    dir="auto"
                    maxLength={2000}
                    value={value}
                    onChange={(event) => {
                      setSaved(false);
                      setValues({ ...values, [item.slot]: event.target.value });
                    }}
                  />
                  {item.quote && !edited && (
                    <span className="small muted" dir="auto">
                      From the patient&apos;s words: “{item.quote}”
                    </span>
                  )}
                </label>
                {corrected && (
                  <label className="field">
                    Reason for this correction
                    <input
                      required
                      maxLength={500}
                      dir="auto"
                      value={reasons[item.slot] ?? ""}
                      onChange={(event) =>
                        setReasons({ ...reasons, [item.slot]: event.target.value })
                      }
                    />
                  </label>
                )}
              </div>
            );
          })}
          <div className="tools">
            {/* Once reviewed, there is only something to save when a line has changed. */}
            <button
              type="submit"
              className="btn"
              disabled={busy || (reviewed && changed.length === 0)}
            >
              {busy
                ? t("working")
                : reviewed
                  ? "Save changes"
                  : "Save and mark as reviewed"}
            </button>
          </div>
        </div>
      </details>
    </form>
  );
}
