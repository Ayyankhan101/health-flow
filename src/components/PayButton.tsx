"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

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

  async function pay() {
    setBusy(true);
    setProblem("");
    const result = await send(`/api/appointments/${appointmentId}/pay`, {});
    if (!result.ok) {
      setProblem(errorText(locale, result.code));
      setBusy(false);
      return;
    }
    router.refresh();
  }

  return (
    <div className="stack">
      <button type="button" className="btn" disabled={busy} onClick={pay}>
        {busy ? t("working") : t("payNow")}
      </button>
      <p className="small muted">{t("payTestMode")}</p>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
