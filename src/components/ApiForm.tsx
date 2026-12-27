"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

/** A form whose named fields are sent as JSON to one of our routes. */
export default function ApiForm({
  url,
  method = "POST",
  locale = "en",
  submitLabel,
  savedLabel,
  transform,
  doneHref,
  submitClass = "btn",
  className = "panel stack",
  children,
}: {
  url: string;
  method?: "POST" | "PUT" | "DELETE";
  locale?: Locale;
  submitLabel: string;
  savedLabel: string;
  transform?: (data: Record<string, string>) => unknown;
  /** Leaves for this address once saved, dropping every page kept in memory. */
  doneHref?: string;
  submitClass?: string;
  className?: string;
  children: ReactNode;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<
      string,
      string
    >;
    setBusy(true);
    setProblem("");
    setSaved(false);
    const result = await send(url, transform ? transform(data) : data, method);
    if (result.ok && doneHref) return window.location.assign(doneHref);
    setBusy(false);
    if (!result.ok) return setProblem(errorText(locale, result.code));
    setSaved(true);
    router.refresh();
  }

  return (
    <form className={className} onSubmit={submit} onChange={() => setSaved(false)}>
      {children}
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
      <button type="submit" className={submitClass} disabled={busy}>
        {busy ? t("working") : submitLabel}
      </button>
    </form>
  );
}
