"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/packages/clinical-protocol";
import { paymentErrorCopy, patientCopy } from "@/i18n/patient";
import { Alert } from "@/components/ui";

/**
 * The confirm button on the checkout screen (Phase 5). The fake provider
 * settles its own reference; on success the patient lands back on the
 * dashboard, where the appointment now reads Paid.
 */
export default function PatientPayConfirm({ locale, reference }: { locale: Locale; reference: string }) {
  const router = useRouter();
  const copy = patientCopy(locale);

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/patient/payments/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference }),
      });
      if (response.status === 401) {
        router.replace("/patient/login");
        return;
      }

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(paymentErrorCopy(locale, data.error ?? ""));
        return;
      }
      router.replace("/patient");
    } catch {
      setError(paymentErrorCopy(locale, "network"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={confirm}
        disabled={busy} aria-busy={busy}
        className="hf-btn hf-btn-primary hf-btn-block px-4 py-3 text-base"
      >
        {busy ? "…" : copy.payLabel}
      </button>

      {error ? (
        <Alert className="mt-3">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
