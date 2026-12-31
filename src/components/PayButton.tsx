"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

/** The visit has changed since the page was loaded: only the page can say how. */
const OUT_OF_DATE = ["already_paid", "not_confirmed", "payment_not_found", "call_over"];

/** The simulated pay button: no real money moves while the fake provider is on. */
export default function PayButton({
  appointmentId,
  locale,
}: {
  appointmentId: string;
  locale: Locale;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const answered = useRef(false);

  // The page that takes this one's place starts at its top, and is read out from there.
  useEffect(
    () => () => {
      if (!answered.current) return;
      window.scrollTo({ top: 0 });
      document.querySelector<HTMLElement>("h1[tabindex]")?.focus({ preventScroll: true });
    },
    [],
  );

  async function pay() {
    setBusy(true);
    setProblem("");
    const result = await send(`/api/appointments/${appointmentId}/pay`, {});
    if (!result.ok) {
      setProblem(errorText(locale, result.code));
      setBusy(false);
      if (!OUT_OF_DATE.includes(result.code)) return;
    }
    answered.current = true;
    router.refresh();
  }

  return (
    <div className="stack">
      <p className="warn">{t("payTestMode")}</p>
      <button type="button" className="btn big" disabled={busy} onClick={pay}>
        {busy ? t("working") : t("payNow")}
      </button>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
