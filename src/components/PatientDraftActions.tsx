"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/packages/clinical-protocol";
import { draftErrorCopy, patientCopy } from "@/i18n/patient";
import { Alert, Badge } from "@/components/ui";

interface TemplateOption {
  id: string;
  name: string;
}

/**
 * The per-appointment draft controls (Phase 4). Pending means nothing has
 * been answered yet — no session, or one still at the consent gate — so the
 * patient picks the interview type and starts; started means the interview is
 * running and only needs reopening; ready means the report exists; closed
 * means the interview is over with no report — never a Start button, which
 * openDraft would refuse with already_finished (payment lands in Phase 5).
 */
export default function PatientDraftActions({
  locale,
  appointmentId,
  status,
  templates,
}: {
  locale: Locale;
  appointmentId: string;
  status: "pending" | "started" | "ready" | "closed";
  templates: TemplateOption[];
}) {
  const router = useRouter();
  const copy = patientCopy(locale);

  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "general");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (status === "ready" || status === "closed") {
    return (
      <span className="mt-3 inline-block">
        <Badge tone={status === "ready" ? "teal" : "neutral"}>
          {status === "ready" ? copy.draftReadyLabel : copy.draftClosedLabel}
        </Badge>
      </span>
    );
  }

  async function open() {
    setBusy(true);
    setError(null);

    try {
      const response = await fetch("/api/patient/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId, templateId, locale }),
      });
      if (response.status === 401) {
        router.replace("/patient/login");
        return;
      }

      const data = (await response.json()) as { error?: string; path?: string };
      if (!response.ok || !data.path) {
        setError(draftErrorCopy(locale, data.error ?? ""));
        return;
      }
      router.push(data.path);
    } catch {
      setError(draftErrorCopy(locale, "network"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-end gap-3">
      {status === "pending" ? (
        <div className="min-w-40 flex-1">
          <label htmlFor={`template-${appointmentId}`} className="hf-label">
            {copy.draftTypeLabel}
          </label>
          <select
            id={`template-${appointmentId}`}
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
            className="hf-field mt-1.5"
          >
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <button
        type="button"
        onClick={open}
        disabled={busy} aria-busy={busy}
        className="hf-btn hf-btn-sm hf-btn-primary"
      >
        {busy
          ? "…"
          : status === "pending"
            ? copy.draftStartLabel
            : copy.draftContinueLabel}
      </button>

      {error ? (
        <Alert className="w-full">
          {error}
        </Alert>
      ) : null}
    </div>
  );
}
