"use client";

import { useState } from "react";

const ERROR_COPY: Record<string, string> = {
  invalid_url: "Enter a full link starting with http:// or https://.",
  appointment_not_found: "This appointment could not be found.",
  cross_origin: "Could not reach the server.",
  network: "Could not reach the server.",
};

/**
 * The doctor's meeting-link field on the appointment page (Phase 6): the
 * clinic's own external room — Healthflow never hosts video, it only stores
 * the link and hands it to the patient once the appointment is paid.
 */
export default function AppointmentMeetingForm({
  appointmentId,
  initial,
}: {
  appointmentId: string;
  initial: string | null;
}) {
  const [url, setUrl] = useState(initial ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);

    try {
      const response = await fetch(`/api/clinic/appointments/${appointmentId}/meeting`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(ERROR_COPY[data.error ?? ""] ?? "Could not save the meeting link.");
        return;
      }
      setSaved(true);
    } catch {
      setError(ERROR_COPY.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label htmlFor={`meeting-${appointmentId}`} className="hf-label">
        External meeting link
      </label>
      <input
        id={`meeting-${appointmentId}`}
        type="url"
        inputMode="url"
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
          setSaved(false);
        }}
        placeholder="https://meet.example.com/…"
        className="hf-field mt-2"
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={save} disabled={busy} className="hf-btn hf-btn-primary px-4 py-2 text-sm">
          {busy ? "Saving…" : "Save link"}
        </button>
        {saved ? (
          <span className="text-sm font-medium text-teal-700 dark:text-teal-300">
            Meeting link saved.
          </span>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 dark:bg-red-950 px-4 py-3 text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}

      <p className="mt-3 text-xs text-stone-400">
        The patient sees this link on their dashboard once the appointment is paid.
      </p>
    </div>
  );
}
