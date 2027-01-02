"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import {
  OUTCOMES,
  OUTCOME_NAMES,
  addUp,
  plural,
  visitsIn,
  type Outcome,
  type VisitBar,
} from "@/lib/admin-overview";
import Link from "./Link";

/** The first round number at or above the highest bar; its half is a whole number too. */
function topOf(highest: number): number {
  for (let unit = 1; ; unit *= 10)
    for (const step of [2, 4, 6, 8, 10, 12, 16])
      if (step * unit >= highest) return step * unit;
}

/** "5 completed, 2 not closed": the outcomes that occurred, in their fixed order. */
const inWords = ({ counts }: VisitBar) =>
  OUTCOMES.filter((outcome) => counts[outcome] > 0)
    .map((outcome) => `${counts[outcome]} ${OUTCOME_NAMES[outcome].toLowerCase()}`)
    .join(", ");

/**
 * Visits over time, each bar split by how they ended. Pointing, tapping or the arrow
 * keys read one bar out above the chart; the names under it leave one outcome standing.
 * Drawn by the server first, so the numbers are there before this code is.
 */
export default function VisitsChart({ bars }: { bars: VisitBar[] }) {
  const [only, setOnly] = useState<Outcome | null>(null);
  const size = (bar: VisitBar) => (only ? bar.counts[only] : visitsIn(bar.counts));
  const highest = Math.max(...bars.map(size));
  const [chosen, setChosen] = useState(() =>
    bars.findIndex((bar) => size(bar) === highest),
  );
  const list = useRef<HTMLAnchorElement>(null);
  const pointer = useRef("");
  const top = topOf(highest);
  const bar = bars[chosen]!;
  const total = addUp(bars.map((row) => row.counts));
  const number = only
    ? `${size(bar)} ${OUTCOME_NAMES[only].toLowerCase()}`
    : plural(size(bar), "visit");
  // The list calls these visits what the chart calls them.
  const status = only && `status=${only === "confirmed" ? "not+closed" : only}&`;
  const detail = only ? "" : inWords(bar);

  function point(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const place = Math.floor(((event.clientX - box.left) / box.width) * bars.length);
    setChosen(Math.min(bars.length - 1, Math.max(0, place)));
  }

  function press(event: KeyboardEvent) {
    const last = bars.length - 1;
    const next = {
      ArrowLeft: Math.max(0, chosen - 1),
      ArrowDown: Math.max(0, chosen - 1),
      ArrowRight: Math.min(last, chosen + 1),
      ArrowUp: Math.min(last, chosen + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (event.key === "Enter") list.current?.click();
    if (next === undefined) return;
    event.preventDefault();
    setChosen(next);
  }

  const labelEvery = bars.length <= 7 ? 1 : bars.length === 28 ? 7 : 3;
  return (
    <>
      <div className="readout">
        <p>
          <span>{bar.name}</span> <strong>{number}</strong> <small>{detail}</small>
        </p>
        {bar.day && size(bar) > 0 && (
          <Link
            ref={list}
            className="more"
            // It changes with every bar pointed at, and each would ask the server.
            prefetch={false}
            href={`/admin/appointments?${status ?? ""}day=${bar.day}`}
          >
            Open the list
          </Link>
        )}
      </div>
      <div className="plot">
        <div className="scale" aria-hidden="true">
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div
          className="columns"
          role="slider"
          tabIndex={0}
          aria-label="Visits over time"
          aria-valuemin={0}
          aria-valuemax={bars.length - 1}
          aria-valuenow={chosen}
          aria-valuetext={`${bar.name}: ${number}${detail && `, ${detail}`}`}
          onPointerMove={point}
          onPointerDown={(event) => {
            pointer.current = event.pointerType;
            point(event);
          }}
          // A finger only reads the bar out; the list then opens from the line above.
          onClick={() => {
            if (pointer.current === "mouse") list.current?.click();
          }}
          onKeyDown={press}
        >
          {bars.map((row, index) => (
            <div key={row.name} className={index === chosen ? "column on" : "column"}>
              <div className="pile" style={{ height: `${(size(row) / top) * 100}%` }}>
                {OUTCOMES.filter(
                  (outcome) => row.counts[outcome] > 0 && (!only || only === outcome),
                ).map((outcome) => (
                  <i
                    key={outcome}
                    className={outcome}
                    style={{ flexGrow: row.counts[outcome] }}
                  />
                ))}
              </div>
              {index % labelEvery === 0 && <small aria-hidden="true">{row.short}</small>}
            </div>
          ))}
        </div>
      </div>
      <div className="legend" role="group" aria-label="Show one outcome">
        {OUTCOMES.map((outcome) => (
          <button
            key={outcome}
            type="button"
            aria-pressed={only === outcome}
            disabled={total[outcome] === 0}
            onClick={() => setOnly(only === outcome ? null : outcome)}
          >
            <i className={outcome} />
            {OUTCOME_NAMES[outcome]} <strong>{total[outcome]}</strong>
          </button>
        ))}
      </div>
    </>
  );
}
