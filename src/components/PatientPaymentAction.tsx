"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/packages/clinical-protocol";
import { patientCopy, paymentErrorCopy } from "@/i18n/patient";

export type PaymentStatus = "none" | "pending" | "failed" | "succeeded";

/**
 * The per-appointment payment controls (Phase 5), rendered only for a ready
 * draft — the checkout is gated on the interview having produced a report.
 * `none` opens the checkout, `pending`/`failed` return to it, and `succeeded`
 * is the terminal Paid badge (the meeting step lands in Phase 6).
 */
export default function PatientPaymentAction({
  locale,
  appointmentId,
  status,
}: {
  locale: Locale;
  appointmentId: string;
  status: PaymentStatus;
}) {
  const router = useRouter();
  const copy = patientCopy(locale);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "succeeded") {
    return (
      <span className="mt-3 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
        {copy.paidLabel}
      </span>
    );
  }

  async function open() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/patient/payments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId }),
      });
      if (response.status === 401) {
        router.replace("/patient/login");
        return;
      }

      const data = (await response.json()) as { error?: string; path?: string };
      if (!response.ok || !data.path) {
        setError(paymentErrorCopy(locale, data.error ?? ""));
        return;
      }
      router.push(data.path);
    } catch {
      setError(paymentErrorCopy(locale, "network"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="hf-btn hf-btn-primary px-4 py-2 text-sm"
      >
        {busy ? "…" : status === "none" ? copy.payLabel : copy.payContinueLabel}
      </button>

      {error ? (
        <p role="alert" className="w-full text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      ) : null}
    </div>
  );
}
