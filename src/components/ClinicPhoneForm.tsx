"use client";

import { useState } from "react";
import { Alert } from "@/components/ui";

export default function ClinicPhoneForm({
  initialPhone,
  canEdit,
}: {
  initialPhone: string | null;
  canEdit: boolean;
}) {
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch("/api/clinic/settings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await response.json()) as { error?: string; phone?: string | null };
      if (!response.ok) {
        setError(data.error ?? "Could not save.");
        return;
      }
      setPhone(data.phone ?? "");
      setSaved(true);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="clinic-phone" className="hf-label">
          Clinic phone number
        </label>
        <input
          id="clinic-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          disabled={!canEdit}
          className="hf-field mt-2"
          placeholder="021 111 222 333"
        />
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Patients see a &ldquo;Call the clinic&rdquo; button with this number when their interview
          ends or if they need help. Leave it blank to hide the button.
        </p>
      </div>

      {error ? <Alert>{error}</Alert> : null}
      {saved ? (
        <p role="status" className="text-sm font-medium text-teal-800 dark:text-teal-300">
          Saved.
        </p>
      ) : null}
      {canEdit ? (
        <button type="submit" disabled={busy} aria-busy={busy} className="hf-btn hf-btn-primary">
          {busy ? "Saving…" : "Save"}
        </button>
      ) : (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Only the clinic admin can change this.
        </p>
      )}
    </form>
  );
}
