"use client";

import { useState } from "react";
import { Alert } from "@/components/ui";

const ERROR_COPY: Record<string, string> = {
  invalid_url: "Enter a full link starting with http:// or https://.",
  no_link: "Save a meeting link first.",
  appointment_not_found: "This appointment could not be found.",
  cross_origin: "Could not reach the server.",
  network: "Could not reach the server.",
};

/**
 * The doctor's meeting-link field on the appointment page (Phase 6): the
 * clinic's own external room — Healthflow never hosts video, it only stores
 * the link, and hands it to the patient only when the doctor gives the go-ahead
 * ("Let the patient join") and the appointment is paid.
 */
export default function AppointmentMeetingForm({
  appointmentId,
  initial,
  initialOpen,
  paymentStatus,
}: {
  appointmentId: string;
  initial: string | null;
  initialOpen: boolean;
  paymentStatus: string | null;
}) {
  const [url, setUrl] = useState(initial ?? "");
  const [savedUrl, setSavedUrl] = useState(initial);
  const [open, setOpen] = useState(initialOpen);
  const [toggling, setToggling] = useState(false);
  const paid = paymentStatus === "succeeded";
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
      // The server closes the meeting only when the link changed: re-confirm to open it.
      if (url.trim() !== savedUrl) setOpen(false);
      setSavedUrl(url.trim());
    } catch {
      setError(ERROR_COPY.network);
    } finally {
      setBusy(false);
    }
  }

  async function toggleOpen() {
    setToggling(true);
    setError(null);
    const target = !open;
    try {
      const response = await fetch(`/api/clinic/appointments/${appointmentId}/meeting`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ open: target }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(ERROR_COPY[data.error ?? ""] ?? "Could not change the meeting.");
        return;
      }
      setOpen(target);
    } catch {
      setError(ERROR_COPY.network);
    } finally {
      setToggling(false);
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
        <button type="button" onClick={save} disabled={busy} aria-busy={busy} className="hf-btn hf-btn-sm hf-btn-primary">
          {busy ? "Saving…" : "Save link"}
        </button>
        {saved ? (
          <span className="text-sm font-medium text-teal-700 dark:text-teal-300">
            Meeting link saved.
          </span>
        ) : null}
      </div>

      {error ? (
        <Alert className="mt-3">
          {error}
        </Alert>
      ) : null}

      <div className="mt-5 rounded-panel border border-stone-200 p-4 dark:border-stone-700">
        <p className="hf-label">Patient access</p>
        <p className="mt-2 text-sm text-stone-700 dark:text-stone-300">
          Payment:{" "}
          <span className={paid ? "font-medium text-teal-700 dark:text-teal-300" : "font-medium"}>
            {paid ? "paid" : "not paid yet"}
          </span>
          {" · "}
          Meeting:{" "}
          <span className={open ? "font-medium text-teal-700 dark:text-teal-300" : "font-medium"}>
            {open ? "open, the patient can join" : "not open"}
          </span>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleOpen}
            disabled={toggling || (!open && !savedUrl)}
            aria-busy={toggling}
            className={open ? "hf-btn hf-btn-sm hf-btn-ghost" : "hf-btn hf-btn-sm hf-btn-primary"}
          >
            {open ? "Close the meeting" : "Let the patient join"}
          </button>
          {!open && !savedUrl ? (
            <span className="text-xs text-stone-600 dark:text-stone-400">Save a link first.</span>
          ) : null}
        </div>
        <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
          Until you open it, the patient sees a disabled Join button that says you will open the
          meeting. Even when open, the link only reaches the patient once the appointment is
          paid. Saving a different link closes the meeting again.
        </p>
      </div>
    </div>
  );
}
