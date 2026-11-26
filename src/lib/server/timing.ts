/**
 * Per-request timing spans, logged as one JSON line when TIMING_LOG=1.
 * Only durations and caller-supplied ids are logged, never patient text.
 */
export type Timer = {
  /** Time an async step, recording it even when it throws. */
  span<T>(name: string, run: () => Promise<T>): Promise<T>;
  /** Record the time since the previous mark (or since the timer started). */
  mark(name: string): void;
  /** Emit the line; a no-op unless TIMING_LOG=1. */
  flush(extra?: Record<string, string | number | boolean | null>): void;
};

const round = (ms: number) => Math.round(ms * 10) / 10;

export function createTimer(label: string): Timer {
  const startedAt = performance.now();
  let last = startedAt;
  const spans: Record<string, number> = {};

  return {
    async span(name, run) {
      const begin = performance.now();
      try {
        return await run();
      } finally {
        const end = performance.now();
        spans[name] = round((spans[name] ?? 0) + (end - begin));
        last = end;
      }
    },
    mark(name) {
      const now = performance.now();
      spans[name] = round((spans[name] ?? 0) + (now - last));
      last = now;
    },
    flush(extra) {
      if (process.env.TIMING_LOG !== "1") return;
      console.info(
        JSON.stringify({
          timing: label,
          ...extra,
          spans,
          totalMs: round(performance.now() - startedAt),
        }),
      );
    },
  };
}
