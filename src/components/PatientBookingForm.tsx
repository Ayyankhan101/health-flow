"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/packages/clinical-protocol";
import { bookingErrorCopy, interpolate, patientCopy } from "@/i18n/patient";
import { formatDateTime } from "@/components/ui";

/**
 * The dashboard's booking form (Phase 3). Errors arrive as stable codes and
 * become localized copy here (bookingErrorCopy); a 401 means the session
 * expired mid-visit, so the patient is sent back to sign in rather than being
 * shown an error they cannot act on.
 */
export default function PatientBookingForm({
  locale,
  doctors,
}: {
  locale: Locale;
  doctors: { id: string; displayName: string }[];
}) {
  const router = useRouter();
  const copy = patientCopy(locale);

  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [when, setWhen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const scheduled = new Date(when);
      if (Number.isNaN(scheduled.getTime())) {
        setError(bookingErrorCopy(locale, "invalid_time"));
        return;
      }

      const response = await fetch("/api/patient/bookings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ doctorId, scheduledFor: scheduled.toISOString() }),
      });
      if (response.status === 401) {
        router.replace("/patient/login");
        return;
      }

      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(bookingErrorCopy(locale, data.error ?? ""));
        return;
      }

      const chosen = doctors.find((doc) => doc.id === doctorId);
      setNotice(
        interpolate(copy.bookSuccess, {
          doctor: chosen?.displayName ?? "",
          time: formatDateTime(scheduled.toISOString(), locale),
        }),
      );
      setWhen("");
      // Re-runs the dashboard's server components so the new appointment
      // appears in the list without a full page load.
      router.refresh();
    } catch {
      setError(bookingErrorCopy(locale, "network"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 border-t border-stone-100 pt-6 dark:border-stone-700">
      <h3 className="text-sm font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        {copy.bookTitle}
      </h3>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-400"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mt-3 rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-800 dark:bg-teal-950 dark:text-teal-300"
        >
          {notice}
        </p>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="book-doctor" className="hf-label">
            {copy.bookDoctorLabel}
          </label>
          <select
            id="book-doctor"
            value={doctorId}
            onChange={(event) => setDoctorId(event.target.value)}
            className="hf-field mt-2"
            required
          >
            {doctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="book-when" className="hf-label">
            {copy.bookTimeLabel}
          </label>
          <input
            id="book-when"
            type="datetime-local"
            value={when}
            onChange={(event) => setWhen(event.target.value)}
            className="hf-field mt-2"
            required
          />
        </div>
      </div>

      <button type="submit" disabled={busy} className="hf-btn hf-btn-primary mt-4 w-full">
        {busy ? "…" : copy.bookSubmitLabel}
      </button>
    </form>
  );
}
