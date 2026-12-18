"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText, translator } from "@/i18n/app";
import type { ReportContent } from "@/lib/server/reports";
import { getSlot, type Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

/**
 * The report as editable lines. The patient submits it (`saveUrl` is the report),
 * or the doctor saves it as reviewed (`saveUrl` is the review action).
 */
export default function ReportForm({
  content,
  locale,
  quoteLabel,
  saveUrl,
  saveLabel,
  savedLabel,
  next,
}: {
  content: ReportContent;
  locale: Locale;
  /** Set when the reader is not the person who said the words. */
  quoteLabel?: string;
  saveUrl: string;
  saveLabel: string;
  savedLabel: string;
  next?: { href: string; label: string };
}) {
  const t = translator(locale);
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(content.items.map((item) => [item.slot, item.value ?? ""])),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    const result = await send(saveUrl, { edits: values });
    setBusy(false);
    if (!result.ok) return setProblem(errorText(locale, result.code));
    setSaved(true);
    router.refresh();
  }

  return (
    <form className="stack" onSubmit={submit}>
      {content.items.map((item) => {
        const edited = values[item.slot] !== (item.value ?? "");
        return (
          <label key={item.slot} className="field line-item">
            <span className="row">
              {getSlot(item.slot)?.label[locale] ?? item.slot}
              {!values[item.slot] && <span className="tag off">{t("missing")}</span>}
              {item.value && !item.verified && !edited && (
                <span className="tag pending">{t("notSure")}</span>
              )}
            </span>
            <textarea
              rows={2}
              dir="auto"
              maxLength={2000}
              value={values[item.slot]}
              onChange={(event) => {
                setSaved(false);
                setValues({ ...values, [item.slot]: event.target.value });
              }}
            />
            {item.quote && !edited && (
              <span className="small muted" dir="auto">
                {quoteLabel ?? t("fromYourWords")}: “{item.quote}”
              </span>
            )}
          </label>
        );
      })}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {saved && (
        <p className="success" role="status">
          {savedLabel}
        </p>
      )}
      <div className="tools">
        <button type="submit" className="btn" disabled={busy}>
          {busy ? t("working") : saveLabel}
        </button>
        {next && saved && (
          <Link className="btn alt" href={next.href}>
            {next.label}
          </Link>
        )}
      </div>
    </form>
  );
}
