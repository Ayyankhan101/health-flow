"use client";

import type { RedFlag } from "@/lib/server/reports";
import type { SlotKey } from "@/packages/clinical-protocol";
import { send } from "./request";

interface Submitted {
  /** Why the visit did not take the answers. They are saved all the same. */
  refused: string | null;
  /** The last check found a warning that was not on the screen yet. */
  warned: boolean;
}

/** Saves the summary as the patient approved it and, with a visit, sends it there. */
export async function submitReport({
  submissionId,
  edits = {},
  knownWarning,
  appointmentId,
}: {
  submissionId: string;
  edits?: Partial<Record<SlotKey, string>>;
  knownWarning: RedFlag | null;
  appointmentId: string | null;
}): Promise<({ ok: true } & Submitted) | { ok: false; code: string }> {
  const saved = await send<{ redFlag: RedFlag | null }>(`/api/reports/${submissionId}`, {
    edits,
  });
  if (!saved.ok) return saved;
  const { redFlag } = saved.data;
  const warned = redFlag !== null && redFlag.ruleId !== knownWarning?.ruleId;
  if (!appointmentId) return { ok: true, refused: null, warned };
  const sent = await send(`/api/appointments/${appointmentId}/attach`, { submissionId });
  return { ok: true, refused: sent.ok ? null : sent.code, warned };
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
