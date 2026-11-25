"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui";

export interface ReportItemView {
  id: string;
  label: string;
  value: string;
  status: string;
  verified: boolean;
  sourceQuote?: string;
  revisions: { newValue: string; reason: string; at: string }[];
}

export default function ReportItemRow({
  reportId,
  item,
}: {
  reportId: string;
  item: ReportItemView;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(item.value);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const response = await fetch(`/api/clinic/reports/${reportId}/corrections`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId: item.id, value, reason }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not save the correction.");
        return;
      }
      setOpen(false);
      setReason("");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  const tone =
    item.status === "not_provided"
      ? "text-stone-600 dark:text-stone-400"
      : item.verified
        ? "text-stone-900 dark:text-stone-100"
        : "text-amber-800 dark:text-amber-300";

  return (
    <div className="border-b border-stone-100 dark:border-stone-800 py-3 last:border-0">
      {/* Mobile: label, value, then status row. sm and up: one wrapping row. */}
      <div className="grid gap-1 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-4">
        <p className="text-xs font-medium tracking-wide text-stone-600 dark:text-stone-400 uppercase sm:min-w-40">
          {item.label}
        </p>
        <p className={`min-w-0 flex-1 text-sm break-words ${tone}`}>{item.value}</p>
        <div className="mt-1 flex items-center gap-2 sm:mt-0">
          {item.status === "not_provided" ? (
            <Badge size="sm">not provided</Badge>
          ) : item.verified ? (
            <Badge size="sm" tone="teal">
              verified
            </Badge>
          ) : (
            <Badge size="sm" tone="amber">
              unverified
            </Badge>
          )}
          <button
            type="button"
            onClick={() => setOpen((previous) => !previous)}
            className="-my-2 px-2 py-2 text-xs text-stone-600 dark:text-stone-400 underline underline-offset-2 hover:text-stone-700 dark:hover:text-stone-300"
          >
            correct
          </button>
        </div>
      </div>

      {item.sourceQuote ? (
        <p className="mt-1 border-s-2 border-stone-200 dark:border-stone-700 ps-3 text-xs leading-relaxed text-stone-600 dark:text-stone-400 italic">
          “{item.sourceQuote}”
        </p>
      ) : item.status !== "not_provided" ? (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
          Not confirmed against the patient&apos;s own words — read the transcript.
        </p>
      ) : null}

      {item.revisions.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {item.revisions.map((revision, index) => (
            <li
              key={`${revision.at}-${index}`}
              className="text-xs text-stone-500 dark:text-stone-400"
            >
              Corrected to “{revision.newValue}” — {revision.reason}
            </li>
          ))}
        </ul>
      ) : null}

      {open ? (
        <form
          onSubmit={submit}
          className="mt-3 rounded-2xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900 p-4"
        >
          <label className="hf-label" htmlFor={`value-${item.id}`}>
            Corrected value
          </label>
          <input
            id={`value-${item.id}`}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className="hf-field mt-2 bg-white dark:bg-stone-800"
          />
          <label className="hf-label mt-3 block" htmlFor={`reason-${item.id}`}>
            Reason for the correction
          </label>
          <input
            id={`reason-${item.id}`}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="e.g. patient clarified the duration in clinic"
            className="hf-field mt-2 bg-white dark:bg-stone-800"
          />
          {error ? (
            <p className="mt-2 text-xs text-red-700 dark:text-red-400">{error}</p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="hf-btn hf-btn-sm hf-btn-primary"
            >
              {busy ? "Saving…" : "Save correction"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="hf-btn hf-btn-sm hf-btn-ghost"
            >
              Cancel
            </button>
          </div>
          <p className="mt-2 text-xs text-stone-600 dark:text-stone-400">
            The patient&apos;s original answer stays in the audit trail.
          </p>
        </form>
      ) : null}
    </div>
  );
}
