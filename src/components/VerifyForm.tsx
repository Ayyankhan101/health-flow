"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

/** Ask for a code, then type it in. While testing, the code is shown right here. */
export default function VerifyForm({
  locale,
  next,
}: {
  locale: Locale;
  /** The page the person came from, to return to once the contact is confirmed. */
  next?: string | null;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [shownCode, setShownCode] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function sendCode() {
    setBusy(true);
    setProblem("");
    const result = await send<{ code?: string }>("/api/verification", {});
    setBusy(false);
    if (!result.ok) return setProblem(errorText(locale, result.code));
    setSent(true);
    setShownCode(result.data.code ?? null);
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    setBusy(true);
    setProblem("");
    const result = await send("/api/verification", { code });
    if (!result.ok) {
      setProblem(errorText(locale, result.code));
      setBusy(false);
      return;
    }
    router.push(next ?? "/doctors");
    router.refresh();
  }

  return (
    <div className="panel stack">
      <button type="button" className="btn outline" disabled={busy} onClick={sendCode}>
        {t("sendCode")}
      </button>
      {shownCode && (
        <div className="info" role="status">
          <p>
            {t("testModeCode")} <strong dir="ltr">{shownCode}</strong>
          </p>
          <p className="small muted">{t("testModeNote")}</p>
        </div>
      )}
      {sent && (
        <form className="stack" onSubmit={confirm}>
          <label className="field">
            {t("codeLabel")}
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              dir="ltr"
              required
            />
          </label>
          <button type="submit" className="btn" disabled={busy}>
            {t("confirm")}
          </button>
        </form>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
