import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { retentionRun } from "@/db/schema";
import { appendAudit } from "./audit";
import { degradeItemsWithoutSource } from "./reports";

export interface RetentionResult {
  audioDeleted: number;
  transcriptsDeleted: number;
  reportsDeleted: number;
  rateLimitWindowsDeleted: number;
  /** Report items flipped to unverified because their transcript was deleted. */
  itemsDegraded: number;
}

/**
 * Applies each clinic's retention windows. Deleting a transcript nulls the
 * source of any report item that cited it, so the item becomes unverified
 * instead of silently disappearing (ADR 0002).
 */
export async function runRetention(): Promise<RetentionResult> {
  const audio = await db.execute(sql`
    with scoped as (
      select u.id
      from utterance u
      join interview_session s on s.id = u.interview_session_id
      join appointment a on a.id = s.appointment_id
      join clinic c on c.id = a.clinic_id
      where u.audio_key is not null
        and u.created_at < now() - (c.retention_audio_days || ' days')::interval
    ), updated as (
      update utterance set audio_key = null, audio_expires_at = null
      where id in (select id from scoped)
      returning 1
    )
    select count(*)::int as n from updated
  `);

  const transcripts = await db.execute(sql`
    with scoped as (
      select u.id
      from utterance u
      join interview_session s on s.id = u.interview_session_id
      join appointment a on a.id = s.appointment_id
      join clinic c on c.id = a.clinic_id
      where u.created_at < now() - (c.retention_transcript_days || ' days')::interval
    ), deleted as (
      delete from utterance where id in (select id from scoped) returning 1
    )
    select count(*)::int as n from deleted
  `);

  // The FK above just nulled the source of anything that cited a deleted
  // transcript; degrade those items to unverified now (ADR 0002).
  const itemsDegraded = await degradeItemsWithoutSource();

  const reports = await db.execute(sql`
    with scoped as (
      select r.id
      from report r
      join interview_session s on s.id = r.interview_session_id
      join appointment a on a.id = s.appointment_id
      join clinic c on c.id = a.clinic_id
      where r.assembled_at < now() - (c.retention_report_days || ' days')::interval
    ), deleted as (
      delete from report where id in (select id from scoped) returning 1
    )
    select count(*)::int as n from deleted
  `);

  // Fixed-window counters stop mattering after a day; without this the
  // rate_limit table grows without bound.
  const rateLimits = await db.execute(sql`
    with stale as (
      select key, window_start from rate_limit
      where window_start < now() - interval '1 day'
    ), deleted as (
      delete from rate_limit
      where (key, window_start) in (select key, window_start from stale)
      returning 1
    )
    select count(*)::int as n from deleted
  `);

  const pick = (result: unknown): number => {
    const rows = (result as { rows?: { n?: number }[] }).rows ?? [];
    return rows[0]?.n ?? 0;
  };

  const result: RetentionResult = {
    audioDeleted: pick(audio),
    transcriptsDeleted: pick(transcripts),
    reportsDeleted: pick(reports),
    rateLimitWindowsDeleted: pick(rateLimits),
    itemsDegraded,
  };

  await db.insert(retentionRun).values({
    audioDeleted: result.audioDeleted,
    transcriptsDeleted: result.transcriptsDeleted,
    reportsDeleted: result.reportsDeleted,
  });

  await appendAudit({
    clinicId: null,
    actorType: "system",
    actorId: null,
    action: "retention.run",
    subjectType: "system",
    subjectId: null,
    metadata: { ...result },
  });

  return result;
}
