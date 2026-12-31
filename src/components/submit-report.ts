"use client";

import type { RedFlag, ReportContent } from "@/lib/server/reports";
import type { SlotKey } from "@/packages/clinical-protocol";
import { send } from "./request";

/** What a save gives back: the summary as it is now, and the pass to open it with. */
export interface Saved {
  version: number;
  content: ReportContent;
  pass: string;
}

interface Submitted {
  /** Why the visit did not take the answers. They are saved all the same. */
  refused: string | null;
  /** The last check found a warning that was not on the screen yet. */
  warned: boolean;
}

/** Saves the summary as the patient approved it and, with a visit, sends it there. */
export async function submitReport({
  submissionId,
  pass,
  edits = {},
  knownWarning,
  appointmentId,
  onSaved,
}: {
  submissionId: string;
  /** From the open report, or from the draft that is finished. */
  pass: string | null;
  edits?: Partial<Record<SlotKey, string>>;
  knownWarning: RedFlag | null;
  appointmentId: string | null;
  /** Called before the visit is asked, which can take a while: a warning cannot wait. */
  onSaved?: (saved: Saved, warned: boolean) => void;
}): Promise<({ ok: true } & Submitted & Saved) | { ok: false; code: string }> {
  const saved = await send<Saved>(`/api/reports/${submissionId}`, { edits, pass });
  if (!saved.ok) return saved;
  const { redFlag } = saved.data.content;
  const warned = redFlag !== null && redFlag.ruleId !== knownWarning?.ruleId;
  onSaved?.(saved.data, warned);
  if (!appointmentId) return { ok: true, refused: null, warned, ...saved.data };
  const sent = await send(`/api/appointments/${appointmentId}/attach`, { submissionId });
  return { ok: true, refused: sent.ok ? null : sent.code, warned, ...saved.data };
}

/** Where the patient goes next. The summary's own page shows a warning on top. */
export function pageAfterSubmit(
  submissionId: string,
  appointmentId: string | null,
  { refused, warned }: Submitted,
): string {
  const report = `/report/${submissionId}`;
  if (!appointmentId) return `${report}?appointment=none`;
  if (refused) return `${report}?appointment=${appointmentId}&refused=${refused}`;
  // That page asks for payment when one is due, and is the appointments list otherwise.
  return warned ? report : `/appointments/${appointmentId}?sent=1`;
}

/** Long enough for a slow connection to bring the next page. */
const HANDED_OVER_MS = 60_000;
interface HandedOver {
  pass: string;
  redFlag: RedFlag | null;
}
let handed: (HandedOver & { submissionId: string; at: number }) | null = null;

/**
 * Lets the summary's page, which comes next, open what the patient has just approved
 * without asking for the password. It is in this page's memory only.
 */
export function handOver(submissionId: string, { redFlag, pass }: HandedOver): void {
  handed = { redFlag, pass, submissionId, at: Date.now() };
}

export function handedOver(submissionId: string): HandedOver | null {
  const fits =
    handed?.submissionId === submissionId && Date.now() - handed.at < HANDED_OVER_MS;
  return fits ? handed : null;
}

export function forgetHandedOver(): void {
  handed = null;
}
