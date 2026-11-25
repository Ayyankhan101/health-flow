/**
 * Pure rules behind the clinic dashboard's appointment list: how a row reads
 * (label and tone), which filter chip it belongs to, which day-group it sits
 * in, and how the search box matches. Kept free of React so it is unit-tested.
 */

import { clinicDayKey } from "./time";

export interface ListRow {
  appointmentId: string;
  patientName: string;
  /** The interview session status, or "no_interview". */
  status: string;
  redFlagRuleId: string | null;
  /** "ready" (waiting for the doctor) or "reviewed"; null when there is no report. */
  reportStatus: string | null;
  reportId: string | null;
}

export type Tone = "neutral" | "teal" | "amber" | "red" | "slate" | "green";
export type FilterKey = "review" | "escalated" | "open" | "reviewed";
export type DayGroup = "today" | "upcoming" | "earlier";

export function statusMeta(row: ListRow): { label: string; tone: Tone } {
  if (row.redFlagRuleId || row.status === "escalated")
    return { label: "Escalated", tone: "red" };
  switch (row.status) {
    case "completed":
      return row.reportStatus === "reviewed"
        ? { label: "Reviewed", tone: "green" }
        : { label: "Report ready", tone: "teal" };
    case "in_progress":
      return { label: "In progress", tone: "amber" };
    case "invited":
      return { label: "Link sent", tone: "neutral" };
    case "abandoned":
      return { label: "Stopped early", tone: "slate" };
    default:
      return { label: "No interview", tone: "neutral" };
  }
}

/** Every row belongs to exactly one filter chip. */
export function filterKeyFor(row: ListRow): FilterKey {
  if (row.redFlagRuleId || row.status === "escalated") return "escalated";
  if (row.reportStatus === "reviewed") return "reviewed";
  if (row.reportId) return "review";
  return "open";
}

/** Same Karachi calendar day as `now` is today; later is upcoming; earlier is earlier. */
export function groupFor(scheduledFor: string, now: Date): DayGroup {
  const day = clinicDayKey(scheduledFor);
  const today = clinicDayKey(now);
  if (day < today) return "earlier";
  return day === today ? "today" : "upcoming";
}

export function initialsOf(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase());
  return letters.length > 0 ? letters.join("") : "?";
}

export function matchesQuery(row: ListRow, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return needle.length === 0 || row.patientName.toLowerCase().includes(needle);
}
