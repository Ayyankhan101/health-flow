"use client";

import { useState } from "react";

export default function InviteLink({ appointmentId }: { appointmentId: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function create() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const response = await fetch(`/api/clinic/appointments/${appointmentId}/invitation`, {
        method: "POST",
      });
      const data = (await response.json()) as { inviteUrl?: string; error?: string };
      if (!response.ok || !data.inviteUrl) {
        setError(data.error ?? "Could not create a link.");
        return;
      }
      setUrl(data.inviteUrl);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <button type="button" onClick={create} disabled={busy} className="hf-btn hf-btn-primary">
        {busy ? "Creating…" : url ? "Create a new link" : "Create interview link"}
      </button>

      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 dark:bg-red-950 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      ) : null}

      {url ? (
        <div className="mt-4 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-4">
          <p className="hf-label">Single-use patient link · valid 72 hours</p>
          <p className="mt-2 break-all font-mono text-xs text-stone-700 dark:text-stone-300">{url}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={copy} className="hf-btn hf-btn-ghost px-4 py-2 text-sm">
              {copied ? "Copied" : "Copy link"}
            </button>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="hf-btn hf-btn-ghost px-4 py-2 text-sm"
            >
              Preview
            </a>
          </div>
          <p className="mt-3 text-xs text-stone-400">
            Send this through the clinic&apos;s usual channel. Creating a new link cancels the previous
            one.
          </p>
        </div>
      ) : null}
    </div>
  );
}
