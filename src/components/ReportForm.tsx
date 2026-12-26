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
 * or the doctor saves it as reviewed (`saveUrl` is the review action). With
 * `sendTo`, the saved report is then sent to that appointment.
 */
export default function ReportForm({
  content,
  locale,
  quoteLabel,
  saveUrl,
  saveLabel,
  savedLabel,
  next,
  sendTo,
  askConsent = false,
}: {
  content: ReportContent;
  locale: Locale;
  /** Set when the reader is not the person who said the words. */
  quoteLabel?: string;
  saveUrl: string;
  saveLabel: string;
  savedLabel: string;
  next?: { href: string; label: string };
  /** The patient's appointment to send this report to once it is saved. */
  sendTo?: { appointmentId: string; submissionId: string };
  /** The patient has not agreed to the current consent text yet, so ask here. */
  askConsent?: boolean;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(content.items.map((item) => [item.slot, item.value ?? ""])),
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);
  const [agreed, setAgreed] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setProblem("");
    if (askConsent) {
      const consent = agreed
        ? await send("/api/consent", {})
        : { ok: false as const, code: "consent_required" };
      if (!consent.ok) {
        setBusy(false);
        return setProblem(errorText(locale, consent.code));
      }
    }
    const result = await send(saveUrl, { edits: values });
    if (!result.ok) {
      setBusy(false);
      return setProblem(errorText(locale, result.code));
    }
    if (sendTo) {
      const sent = await send(`/api/appointments/${sendTo.appointmentId}/attach`, {
        submissionId: sendTo.submissionId,
      });
      // Stay busy until the page changes, so it cannot be sent twice. That page asks
      // for payment when one is due and is the appointments list otherwise.
      if (sent.ok) return router.push(`/appointments/${sendTo.appointmentId}`);
      // The answers are saved; only sending them to this appointment was refused.
      setBusy(false);
      setProblem(errorText(locale, sent.code));
      return router.refresh();
    }
    setBusy(false);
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
      {askConsent && (
        <label className="check consent">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
          />
          <span>{t("consentLabel")}</span>
        </label>
      )}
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
