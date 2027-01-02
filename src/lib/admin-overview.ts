import { formatClinicDay } from "./time";

/** How far back the administrator's overview looks. Whole weeks, so weekdays compare. */
export const RANGES = [7, 28, 84] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_NAMES: Record<Range, string> = {
  7: "7 days",
  28: "4 weeks",
  84: "12 weeks",
};

/** How a visit ended. One that is over and still confirmed was never closed. */
export const OUTCOMES = ["completed", "confirmed", "cancelled", "missed"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export type Counts = Record<Outcome, number>;

export const OUTCOME_NAMES: Record<Outcome, string> = {
  completed: "Completed",
  confirmed: "Not closed",
  cancelled: "Cancelled",
  missed: "Missed",
};

export const noVisits = (): Counts => ({
  completed: 0,
  confirmed: 0,
  cancelled: 0,
  missed: 0,
});

export const visitsIn = (counts: Counts) =>
  OUTCOMES.reduce((sum, outcome) => sum + counts[outcome], 0);

export function addUp(rows: readonly Counts[]): Counts {
  const sum = noVisits();
  for (const row of rows) for (const outcome of OUTCOMES) sum[outcome] += row[outcome];
  return sum;
}

export interface VisitBar {
  /** The day, when the bar is a single one and so has a list to open. */
  day: string | null;
  /** Under the bar. */
  short: string;
  /** In the line that reads the bar out. */
  name: string;
  counts: Counts;
}

/** One bar for each day; for each week once the days would be too thin to touch. */
export function visitBars(visits: readonly ({ day: string } & Counts)[]): VisitBar[] {
  const short = (day: string) =>
    formatClinicDay(day, "en-GB", { day: "numeric", month: "short" });
  const step = visits.length > 28 ? 7 : 1;
  const bars: VisitBar[] = [];
  for (let first = 0; first < visits.length; first += step) {
    const days = visits.slice(first, first + step);
    const from = days[0]!.day;
    bars.push({
      day: step === 1 ? from : null,
      short:
        visits.length === 7
          ? formatClinicDay(from, "en-GB", { weekday: "short" })
          : short(from),
      name:
        step === 1
          ? formatClinicDay(from, "en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })
          : `${short(from)} to ${short(days.at(-1)!.day)}`,
      counts: addUp(days),
    });
  }
  return bars;
}

export const plural = (total: number, one: string, many = `${one}s`) =>
  `${total} ${total === 1 ? one : many}`;
