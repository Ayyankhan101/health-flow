import Icon from "@/components/Icon";
import Link from "@/components/Link";
import {
  BusyTimes,
  FieldRanks,
  Kpi,
  RangeSwitch,
  WeekAhead,
  namesOf,
} from "@/components/OverviewParts";
import VisitsChart from "@/components/VisitsChart";
import {
  OUTCOMES,
  OUTCOME_NAMES,
  RANGES,
  RANGE_NAMES,
  addUp,
  plural,
  visitBars,
  visitsIn,
} from "@/lib/admin-overview";
import { activityCounts } from "@/lib/server/admin";
import { adminOverview } from "@/lib/server/admin-dashboard";
import { auditLogState, type AuditLogState } from "@/lib/server/audit-check";
import { requirePage } from "@/lib/server/session";
import { clinicClock, clinicDayKey, formatClinicDay } from "@/lib/time";
import "./overview.css";

export const dynamic = "force-dynamic";

/**
 * Where an administrator lands, in the order of the questions they come with: must I do
 * something, what is happening now, what comes next, and is it going well.
 */
export default async function Overview({
  searchParams,
}: {
  searchParams: Promise<{ days?: string | string[] }>;
}) {
  await requirePage("admin", "/admin");
  const asked = (await searchParams).days;
  const range = RANGES.find((days) => String(days) === asked) ?? 28;
  const now = new Date();
  const [counts, overview, log] = await Promise.all([
    activityCounts(now),
    adminOverview(range, now),
    auditLogState(now),
  ]);
  const { today, pending, notClosed, visits, before, newPatients, week } = overview;
  const day = clinicDayKey(now);
  const total = addUp(visits);
  const booked = visitsIn(total);
  const bookedBefore = visitsIn(before);
  const bars = visitBars(visits);
  const mine = notClosed.left.reduce((sum, row) => sum + row.total, 0);

  const totals: [string, number, string][] = [
    ["Patients", counts.patients, "/admin/patients"],
    [
      "Deactivated patients",
      counts.deactivatedPatients,
      "/admin/patients?account=deactivated",
    ],
    ["Approved doctors", counts.approvedDoctors, "/admin/doctors?status=approved"],
    ["Confirmed visits", counts.confirmed, "/admin/appointments?status=confirmed"],
    ["Completed visits", counts.completed, "/admin/appointments?status=completed"],
    ["Cancelled visits", counts.cancelled, "/admin/appointments?status=cancelled"],
    ["Missed visits", counts.missed, "/admin/appointments?status=missed"],
  ];

  return (
    <div className="wrap page overview" dir="ltr">
      <header className="band">
        <div>
          <p>
            {formatClinicDay(day, "en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1>{heading(pending.ready, mine, log.state)}</h1>
          <p>
            Accounts and appointment times only. Clinical content is never shown to an
            administrator.
          </p>
        </div>
        <Link href={`/admin/appointments?day=${day}`}>
          <strong>{counts.today}</strong>
          <span>{counts.today === 1 ? "visit today" : "visits today"}</span>
          <small>{todayInWords(today)}</small>
        </Link>
      </header>

      <div className="ahead">
        <div className="tasks">
          <Link className="panel task" href="/admin/doctors?status=pending">
            <Icon
              name={pending.ready > 0 ? "shield" : "check"}
              className={pending.ready > 0 ? "due" : "calm"}
            />
            <span>
              <strong>
                {pending.total === 0
                  ? "No doctor is waiting for verification"
                  : `${plural(pending.total, "doctor")} waiting for verification`}
              </strong>
              <small>
                {pending.since
                  ? `${pending.ready} sent their documents. The first came on ${formatClinicDay(clinicDayKey(pending.since), "en-GB", { day: "numeric", month: "long" })}.`
                  : pending.total > 0
                    ? "No documents sent yet, so there is nothing to check."
                    : "New applications appear here."}
              </small>
            </span>
          </Link>
          <Link className="panel task" href="/admin/appointments?status=not+closed">
            <Icon
              name={notClosed.total > 0 ? "calendar" : "check"}
              className={mine > 0 ? "due" : notClosed.total > 0 ? "theirs" : "calm"}
            />
            <span>
              <strong>
                {notClosed.total === 0
                  ? "Every past visit is closed"
                  : `${plural(notClosed.total, "past visit")} not closed`}
              </strong>
              <small>
                {notClosed.total === 0
                  ? "Doctors completed them or marked them as missed."
                  : [
                      mine > 0 &&
                        `${withTotals(notClosed.left)} can no longer close visits. Cancel ${mine === 1 ? "this one" : "these"} yourself.`,
                      notClosed.doctors.length > 0 &&
                        `Only the doctor can complete a visit or mark it as missed. Waiting on ${withTotals(notClosed.doctors)}.`,
                    ]
                      .filter(Boolean)
                      .join(" ")}
              </small>
            </span>
          </Link>
          {log.state !== "fine" && (
            <div className="panel task">
              <Icon name="shield" className="theirs" />
              <span>
                <strong>{logInWords(log)}</strong>
                <small>
                  It keeps who opened or changed something, and the server checks it every
                  night. Tell the person who runs the server.
                </small>
              </span>
            </div>
          )}
        </div>
        <WeekAhead week={week} />
      </div>

      <section>
        <div className="over">
          <h2>How it is going</h2>
          <RangeSwitch value={range} ranges={RANGES} />
        </div>
        <p className="muted">
          Green is the last {RANGE_NAMES[range]} up to yesterday. Grey is the{" "}
          {RANGE_NAMES[range]} before.
        </p>
        <div className="kpis">
          <Kpi
            label="Visits"
            now={booked}
            before={bookedBefore}
            note={booked === 0 ? "No visits" : about(booked / range)}
            better="more"
          />
          <Kpi
            label="Completed"
            now={total.completed}
            before={before.completed}
            share={{ now: booked, before: bookedBefore }}
            better="more"
          />
          <Kpi
            label="Cancelled or missed"
            now={total.cancelled + total.missed}
            before={before.cancelled + before.missed}
            share={{ now: booked, before: bookedBefore }}
            better="less"
          />
          <Kpi
            label="New patients"
            now={newPatients.now}
            before={newPatients.before}
            note={`${counts.patients} in all`}
            better="more"
          />
        </div>

        {booked === 0 ? (
          <div className="empty">No visits in these {RANGE_NAMES[range]}.</div>
        ) : (
          <>
            <div className="panel visits">
              <h3>{range === 84 ? "Visits each week" : "Visits each day"}</h3>
              {/* Another range is another chart: nothing of the old choice may stay. */}
              <VisitsChart key={range} bars={bars} />
              <details>
                <summary>Show as a table</summary>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">{range === 84 ? "Week" : "Day"}</th>
                        {OUTCOMES.map((outcome) => (
                          <th key={outcome} scope="col">
                            {OUTCOME_NAMES[outcome]}
                          </th>
                        ))}
                        <th scope="col">All</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bars.map((bar) => (
                        <tr key={bar.name}>
                          <th scope="row">{bar.name}</th>
                          {OUTCOMES.map((outcome) => (
                            <td key={outcome}>{bar.counts[outcome]}</td>
                          ))}
                          <td>{visitsIn(bar.counts)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
            <div className="pair">
              <div className="panel">
                <h3>Busiest times</h3>
                <BusyTimes times={overview.times} />
              </div>
              <div className="panel">
                <h3>Visits by type of doctor</h3>
                <p className="muted">Open a row to see its doctors.</p>
                <FieldRanks fields={overview.fields} />
              </div>
            </div>
          </>
        )}
      </section>

      <section>
        <h2>Everything so far</h2>
        <div className="totals">
          {totals.map(([label, value, href]) => (
            <Link key={label} href={href}>
              <strong>{value}</strong>
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

const withTotals = (doctors: { name: string; total: number }[]) =>
  namesOf(doctors.map((row) => `${row.name} (${row.total})`));

/** "About 4 a day". Fewer than one a day is told by the week, so that it is never 0. */
function about(perDay: number): string {
  const [number, time] = perDay < 1 ? [perDay * 7, "week"] : [perDay, "day"];
  return `About ${Math.round(number * 10) / 10} a ${time}`;
}

/** What the administrator has to do, in one line. */
function logInWords(log: AuditLogState): string {
  if (log.state === "never") return "The audit log has not been checked yet";
  if (log.state === "broken") return "Entries of the audit log were changed or removed";
  if (log.state === "open") return "The database does not protect the audit log";
  const day = formatClinicDay(clinicDayKey(log.checkedAt), "en-GB", {
    day: "numeric",
    month: "long",
  });
  return `The audit log was last checked on ${day}`;
}

function heading(ready: number, visits: number, log: AuditLogState["state"]): string {
  if (ready > 0 && visits > 0)
    return `${plural(ready, "doctor")} and ${plural(visits, "past visit")} need you`;
  if (ready > 0)
    return `${plural(ready, "doctor is", "doctors are")} ready to be checked`;
  if (visits > 0) return `${plural(visits, "past visit needs", "past visits need")} you`;
  return log === "fine" ? "Nothing needs you now" : "The audit log needs a look";
}

function todayInWords({
  completed,
  started,
  toCome,
  notClosed,
  cancelled,
  missed,
  next,
}: Awaited<ReturnType<typeof adminOverview>>["today"]): string {
  const parts = [
    [completed, "completed"],
    [started, "started"],
    [toCome, "to come"],
    [notClosed, "not closed"],
    [cancelled, "cancelled"],
    [missed, "missed"],
  ]
    .filter(([total]) => total !== 0)
    .map(([total, word]) => `${total} ${word}`);
  if (parts.length === 0) return "Nothing is booked for today.";
  return `${parts.join(", ")}.${next ? ` The next one is at ${clinicClock(next)}.` : ""}`;
}
