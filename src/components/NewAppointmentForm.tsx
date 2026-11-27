"use client";

import { useState } from "react";
import { Alert } from "@/components/ui";

interface TemplateOption {
  id: string;
  name: string;
}

const LOCALES = [
  { value: "en", label: "English" },
  { value: "roman_ur", label: "Roman Urdu" },
  { value: "ur", label: "اردو" },
  { value: "ps", label: "پښتو" },
];

function defaultSlot(): string {
  const date = new Date(Date.now() + 24 * 60 * 60 * 1000);
  date.setHours(10, 0, 0, 0);
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60 * 1000).toISOString().slice(0, 16);
}

export default function NewAppointmentForm({ templates }: { templates: TemplateOption[] }) {
  const [patientName, setPatientName] = useState("");
  const [phone, setPhone] = useState("");
  const [scheduledFor, setScheduledFor] = useState(defaultSlot);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "general");
  const [locale, setLocale] = useState("en");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    appointmentId: string;
    inviteUrl: string;
    whatsappUrl: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setCreated(null);

    try {
      const response = await fetch("/api/clinic/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          patientName,
          phone: phone || undefined,
          scheduledFor: new Date(scheduledFor).toISOString(),
          templateId,
          locale,
        }),
      });
      const data = (await response.json()) as {
        appointmentId?: string;
        inviteUrl?: string;
        whatsappUrl?: string | null;
        error?: string;
      };
      if (!response.ok || !data.appointmentId || !data.inviteUrl) {
        setError(data.error ?? "Could not create the appointment.");
        return;
      }
      setCreated({
        appointmentId: data.appointmentId,
        inviteUrl: data.inviteUrl,
        whatsappUrl: data.whatsappUrl ?? null,
      });
      setPatientName("");
      setPhone("");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.inviteUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} className="hf-card space-y-4 p-6 sm:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="patientName" className="hf-label">
              Patient first name
            </label>
            <input
              id="patientName"
              value={patientName}
              onChange={(event) => setPatientName(event.target.value)}
              className="hf-field mt-2"
              required
              maxLength={80}
            />
          </div>

          <div>
            <label htmlFor="phone" className="hf-label">
              Phone (optional, encrypted)
            </label>
            <input
              id="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="hf-field mt-2"
              inputMode="tel"
            />
          </div>

          <div>
            <label htmlFor="scheduledFor" className="hf-label">
              Appointment time
            </label>
            <input
              id="scheduledFor"
              type="datetime-local"
              value={scheduledFor}
              onChange={(event) => setScheduledFor(event.target.value)}
              className="hf-field mt-2"
              required
            />
          </div>

          <div>
            <label htmlFor="templateId" className="hf-label">
              Interview template
            </label>
            <select
              id="templateId"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
              className="hf-field mt-2"
            >
              {templates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="locale" className="hf-label">
              Default language
            </label>
            <select
              id="locale"
              value={locale}
              onChange={(event) => setLocale(event.target.value)}
              className="hf-field mt-2"
            >
              {LOCALES.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error ? (
          <Alert>
            {error}
          </Alert>
        ) : null}

        <button type="submit" disabled={busy} aria-busy={busy} className="hf-btn hf-btn-primary">
          {busy ? "Creating…" : "Create appointment and link"}
        </button>
      </form>

      {created ? (
        <div className="hf-card mt-4 border-teal-200 dark:border-teal-900 p-6">
          <p className="hf-label text-teal-800 dark:text-teal-300">Interview link ready</p>
          <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
            Send this single-use link to the patient. It expires in 72 hours.
          </p>
          <p className="mt-3 break-all rounded-xl bg-stone-50 dark:bg-stone-900 p-3 font-mono text-xs text-stone-700 dark:text-stone-300">
            {created.inviteUrl}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {created.whatsappUrl ? (
              <a
                href={created.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="hf-btn hf-btn-sm hf-btn-primary"
              >
                Send on WhatsApp
              </a>
            ) : null}
            <button
              type="button"
              onClick={copy}
              className={created.whatsappUrl ? "hf-btn hf-btn-sm hf-btn-ghost" : "hf-btn hf-btn-sm hf-btn-primary"}
            >
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={`/clinic/appointments/${created.appointmentId}`}
              className="hf-btn hf-btn-sm hf-btn-ghost"
            >
              Open appointment
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}
