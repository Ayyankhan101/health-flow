"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText, translator } from "@/i18n/app";
import type { ReportContent } from "@/lib/server/reports";
import { getSlot } from "@/packages/clinical-protocol";
import { send } from "./request";

const t = translator("en");

/**
 * The report as lines a doctor can correct. Each changed line needs a reason, and
 * only those are sent. Saving also marks the report as reviewed.
 */
export default function ReportForm({
  content,
  saveUrl,
  saveLabel,
  version,
}: {
  content: ReportContent;
  saveUrl: string;
  saveLabel: string;
  /** The report version on screen. A newer one replaces the lines that it changed. */
  version: number;
}) {
  const router = useRouter();
  const fromContent = () =>
    Object.fromEntries(content.items.map((item) => [item.slot, item.value ?? ""]));
  const [values, setValues] = useState<Record<string, string>>(fromContent);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    const changed = content.items
      .filter((item) => (values[item.slot] ?? "").trim() !== (item.value ?? ""))
      .map((item) => [item.slot, values[item.slot]]);
    const result = await send(saveUrl, {
      edits: Object.fromEntries(changed),
      reasons,
      version,
    });
    setBusy(false);
    if (result.ok) setSaved(true);
    else setProblem(errorText("en", result.code));
    if (result.ok || result.code === "report_changed") router.refresh();
  }

  return (
    <form className="stack" onSubmit={submit}>
      {content.items.map((item) => {
        const value = values[item.slot] ?? "";
        const edited = value !== (item.value ?? "");
        const corrected = value.trim() !== (item.value ?? "");
        return (
          <div key={item.slot} className="line-item">
            <label className="field">
              <span className="row">
                {getSlot(item.slot)?.label.en ?? item.slot}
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
      <div className="tools">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t("working") : saveLabel}
        </button>
      </div>
    </form>
  );
}
