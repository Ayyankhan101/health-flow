import { RANGE_NAMES, plural, type Range } from "@/lib/admin-overview";
import { formatClinicDay } from "@/lib/time";
import Icon from "./Icon";
import Link from "./Link";

/**
 * One number against the same length of time before it: in words, and as two bars on one
 * scale. `share` turns both into a part of the visits, which the line under it spells out.
 */
export function Kpi({
  label,
  now,
  before,
  share,
  note,
  better,
}: {
  label: string;
  now: number;
  before: number;
  share?: { now: number; before: number };
  note?: string;
  /** Which way is good news. */
  better: "more" | "less";
}) {
  const part = (value: number, whole: number) =>
    whole === 0 ? null : Math.round((value / whole) * 100);
  const shown = share ? part(now, share.now) : now;
  const was = share ? part(before, share.before) : before;
  const unit = share ? "%" : "";
  const scale = share ? 100 : Math.max(now, before, 1);
  const change = shown === null || was === null ? 0 : shown - was;
  const good = change > 0 === (better === "more");
  return (
    <div className="panel kpi">
      <span>{label}</span>
      <strong>{shown === null ? "–" : `${shown}${unit}`}</strong>
      <small>
        {!share
          ? note
          : share.now === 0
            ? "No visits"
            : `${now} of ${plural(share.now, "visit")}`}
      </small>
      <div className="versus" aria-hidden="true">
        <i style={{ width: `${((shown ?? 0) / scale) * 100}%` }} />
        <i style={{ width: `${((was ?? 0) / scale) * 100}%` }} />
      </div>
      <p className={change === 0 ? "" : good ? "good" : "bad"}>
        {change !== 0 && <Icon name={change > 0 ? "rise" : "fall"} />}
        {shown === null || was === null
          ? "Nothing to compare with"
          : change === 0
            ? "Same as before"
            : `${change > 0 ? "Up" : "Down"} from ${was}${unit}`}
      </p>
    </div>
  );
}

const clock = (hour: number) =>
  hour % 24 === 0
    ? "midnight"
    : hour === 12
      ? "12 noon"
      : `${hour % 12} ${hour < 12 ? "am" : "pm"}`;

const WEEKDAYS = "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" ");

/** Weekdays by two hours. The number stands in each box, so the colour only helps. */
export function BusyTimes({
  times,
}: {
  times: { weekday: number; hour: number; total: number }[];
}) {
  const blocks = times.map((row) => Math.floor(row.hour / 2));
  const first = Math.min(...blocks);
  const columns = Array.from(
    { length: Math.max(...blocks) - first + 1 },
    (_, index) => (first + index) * 2,
  );
  const cells = WEEKDAYS.map((_, day) =>
    columns.map((from) =>
      times
        .filter((row) => row.weekday === day + 1 && Math.floor(row.hour / 2) * 2 === from)
        .reduce((sum, row) => sum + row.total, 0),
    ),
  );
  const most = Math.max(...cells.flat());
  const fullest = cells.flatMap((row, day) =>
    row.flatMap((total, column) =>
      total === most ? [{ day, from: columns[column]! }] : [],
    ),
  );
  return (
    <>
      <p className="muted">
        {fullest.length === 1
          ? `The fullest time is ${WEEKDAYS[fullest[0]!.day]}, ${clock(fullest[0]!.from)} to ${clock(fullest[0]!.from + 2)}.`
          : "The stronger the colour, the more visits."}
      </p>
      <div className="scroll">
        <table className="heat" style={{ minWidth: (columns.length + 1) * 36 }}>
          <thead>
            <tr>
              <th aria-label="Day" />
              {columns.map((from) => (
                <th key={from} scope="col">
                  {from === 0 ? "12 am" : clock(from)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cells.map((row, day) => (
              <tr key={WEEKDAYS[day]}>
                <th scope="row" aria-label={WEEKDAYS[day]}>
                  {WEEKDAYS[day]!.slice(0, 3)}
                </th>
                {row.map((total, column) => (
                  <td key={columns[column]} data-level={Math.ceil((total / most) * 4)}>
                    {total}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Ranked, in one colour: the length says it, and each row opens the doctors of the field. */
export function FieldRanks({ fields }: { fields: { field: string; total: number }[] }) {
  const most = fields[0]!.total;
  return (
    <ol className="ranks">
      {fields.map(({ field, total }) => (
        <li key={field}>
          <Link href={`/admin/doctors?q=${encodeURIComponent(field)}`}>
            <span>{field}</span> <strong>{total}</strong>
            <i style={{ width: `${(total / most) * 100}%` }} />
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** What is booked from tomorrow on. Each day opens the list with exactly these visits. */
export function WeekAhead({
  week,
}: {
  week: {
    days: { day: string; booked: number }[];
    openTimes: number;
    unpaid: number;
    doctors: number;
    withoutTime: string[];
  };
}) {
  const booked = week.days.reduce((sum, row) => sum + row.booked, 0);
  const most = Math.max(...week.days.map((row) => row.booked), 1);
  const without = week.withoutTime.length;
  return (
    <section className="panel week">
      <h2>The next 7 days</h2>
      <p className="muted">
        {plural(booked, "visit is", "visits are")} booked and{" "}
        {plural(week.openTimes, "time is", "times are")} still open.
        {week.unpaid > 0 &&
          ` ${week.unpaid} of these visits ${week.unpaid === 1 ? "was" : "were"} not paid in time, so others can book ${week.unpaid === 1 ? "its time" : "their times"} too.`}
      </p>
      <div className="days-ahead">
        {week.days.map(({ day, booked: total }) => (
          <Link
            key={day}
            href={`/admin/appointments?status=confirmed&day=${day}`}
            aria-label={`${formatClinicDay(day, "en-GB", { weekday: "long", day: "numeric", month: "long" })}: ${plural(total, "visit")} booked`}
          >
            <strong>{total}</strong>
            <span className="track">
              <i style={{ height: `${(total / most) * 100}%` }} />
            </span>
            <small>{formatClinicDay(day, "en-GB", { weekday: "short" })}</small>
            <small>{formatClinicDay(day, "en-GB", { day: "numeric" })}</small>
          </Link>
        ))}
      </div>
      {week.doctors > 0 && (
        <p className={without > 0 ? "warn" : "muted"}>
          {without > 0
            ? `${without} of ${plural(week.doctors, "doctor")} ${without === 1 ? "has" : "have"} no open time: ${namesOf(week.withoutTime)}.`
            : week.doctors === 1
              ? "The only doctor has open times."
              : `All ${week.doctors} doctors have open times.`}
        </p>
      )}
    </section>
  );
}

/** The first three, and how many more there are. */
export function namesOf(names: string[]): string {
  const rest = names.length - 3;
  if (rest > 0) return `${names.slice(0, 3).join(", ")} and ${rest} more`;
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** One row above everything it changes. A plain link, so it can be kept and shared. */
export function RangeSwitch({
  value,
  ranges,
}: {
  value: Range;
  ranges: readonly Range[];
}) {
  return (
    <div className="range" role="group" aria-label="How far back">
      {ranges.map((days) => (
        <Link
          key={days}
          href={`/admin?days=${days}`}
          scroll={false}
          aria-current={days === value ? "true" : undefined}
        >
          {RANGE_NAMES[days]}
        </Link>
      ))}
    </div>
  );
}
