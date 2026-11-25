"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge, cx } from "@/components/ui";
import {
  filterKeyFor,
  initialsOf,
  matchesQuery,
  statusMeta,
  type DayGroup,
  type FilterKey,
  type ListRow,
} from "@/lib/appointment-list";

export interface AppointmentItem extends ListRow {
  /** ISO time; used by the server for ordering. */
  scheduledFor: string;
  /** Formatted on the server so server and browser render the same text. */
  whenLabel: string;
  templateLabel: string;
  group: DayGroup;
  quality: { verified: number; notProvided: number; total: number } | null;
}

type Filter = "all" | FilterKey;

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "all", label: "All" },
  { key: "review", label: "Needs review" },
  { key: "escalated", label: "Escalated" },
  { key: "open", label: "In flight" },
  { key: "reviewed", label: "Reviewed" },
];

const GROUPS: Array<{ key: DayGroup; label: string }> = [
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "earlier", label: "Earlier" },
];

const EARLIER_COLLAPSED = 8;

/**
 * The clinic dashboard's list. A doctor lands on a lot of rows; the chips and
 * the search box let them go straight to what needs attention (escalations
 * first), and the day groups keep "now" apart from history.
 */
export default function AppointmentList({ items }: { items: AppointmentItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [showAllEarlier, setShowAllEarlier] = useState(false);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = {
      all: items.length,
      review: 0,
      escalated: 0,
      open: 0,
      reviewed: 0,
    };
    for (const item of items) result[filterKeyFor(item)] += 1;
    return result;
  }, [items]);

  const visible = useMemo(
    () =>
      items.filter(
        (item) =>
          (filter === "all" || filterKeyFor(item) === filter) &&
          matchesQuery(item, query),
      ),
    [items, filter, query],
  );

  const searching = filter !== "all" || query.trim().length > 0;

  return (
    <div data-tour="appointments" className="space-y-6">
      <div className="space-y-3">
        <div
          role="group"
          aria-label="Filter appointments"
          className="flex flex-wrap gap-2"
        >
          {FILTERS.map((entry) => {
            const active = filter === entry.key;
            return (
              <button
                key={entry.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(entry.key)}
                className={cx(
                  "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
                  active
                    ? "border-teal-700 bg-teal-700 text-white dark:border-teal-400 dark:bg-teal-400 dark:text-stone-950"
                    : "border-stone-200 bg-white text-stone-700 hover:border-teal-700/40 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300",
                )}
              >
                {entry.label}
                <span
                  className={cx(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    active
                      ? "bg-white/20"
                      : "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400",
                  )}
                >
                  {counts[entry.key]}
                </span>
              </button>
            );
          })}
        </div>

        <div>
          <label htmlFor="patient-search" className="sr-only">
            Search patients
          </label>
          <input
            id="patient-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search patients by name"
            autoComplete="off"
            className="hf-field sm:max-w-sm"
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="hf-card p-8 text-center">
          <p className="text-base font-medium text-stone-900 dark:text-stone-100">
            No appointments match
          </p>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Try another filter or a different name.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setQuery("");
            }}
            className="hf-btn hf-btn-sm hf-btn-ghost mt-4"
          >
            Clear filters
          </button>
        </div>
      ) : (
        GROUPS.map((group) => {
          const inGroup = visible.filter((item) => item.group === group.key);
          if (inGroup.length === 0) return null;
          const collapse = group.key === "earlier" && !showAllEarlier && !searching;
          const shown = collapse ? inGroup.slice(0, EARLIER_COLLAPSED) : inGroup;
          return (
            <section key={group.key} aria-label={group.label}>
              <h2 className="hf-label mb-2 flex items-center gap-2">
                {group.label}
                <span className="rounded-full bg-stone-100 px-1.5 text-[0.7rem] text-stone-600 tabular-nums dark:bg-stone-800 dark:text-stone-400">
                  {inGroup.length}
                </span>
              </h2>
              <ul className="space-y-2">
                {shown.map((item) => (
                  <Row key={item.appointmentId} item={item} />
                ))}
              </ul>
              {collapse && inGroup.length > EARLIER_COLLAPSED ? (
                <button
                  type="button"
                  onClick={() => setShowAllEarlier(true)}
                  className="hf-btn hf-btn-sm hf-btn-ghost mt-3"
                >
                  Show all {inGroup.length}
                </button>
              ) : null}
            </section>
          );
        })
      )}
    </div>
  );
}

function Row({ item }: { item: AppointmentItem }) {
  const meta = statusMeta(item);
  const escalated = meta.tone === "red";
  const pct =
    item.quality && item.quality.total > 0
      ? Math.round((item.quality.verified / item.quality.total) * 100)
      : 0;

  return (
    <li
      className={cx(
        "hf-card hf-card-hover relative grid gap-3 overflow-hidden p-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-5 sm:p-5",
      )}
    >
      {escalated ? (
        <span aria-hidden className="absolute inset-y-0 start-0 w-1.5 bg-red-500" />
      ) : null}
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={cx(
            "grid size-10 shrink-0 place-items-center rounded-full text-sm font-semibold",
            escalated
              ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400"
              : "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
          )}
        >
          {initialsOf(item.patientName)}
        </span>
        <div className="min-w-0">
          <p className="break-words text-base font-medium text-stone-900 dark:text-stone-100">
            {item.patientName}
          </p>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {item.whenLabel} · {item.templateLabel}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        {item.quality ? (
          <>
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {item.quality.verified}/{item.quality.total} items verified ·{" "}
              {item.quality.notProvided} not provided
            </p>
            <div
              role="progressbar"
              aria-label="Items verified"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pct}
              className="mt-1.5 h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
            >
              <div
                className="h-full rounded-full bg-teal-700 dark:bg-teal-400"
                style={{ width: `${pct}%` }}
              />
            </div>
          </>
        ) : (
          <p className="text-xs text-stone-600 dark:text-stone-400">Report not ready</p>
        )}
      </div>

      <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
        <Badge tone={meta.tone}>{meta.label}</Badge>
        <div className="flex w-full gap-2 sm:w-auto">
          <Link
            href={`/clinic/appointments/${item.appointmentId}`}
            className="hf-btn hf-btn-sm hf-btn-ghost flex-1 whitespace-nowrap sm:flex-none"
          >
            Appointment
          </Link>
          {item.reportId ? (
            <Link
              href={`/clinic/reports/${item.reportId}`}
              className="hf-btn hf-btn-sm hf-btn-primary flex-1 whitespace-nowrap sm:flex-none"
            >
              Open report
            </Link>
          ) : null}
        </div>
      </div>
    </li>
  );
}
