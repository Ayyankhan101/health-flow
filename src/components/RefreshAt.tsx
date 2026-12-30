"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** setTimeout keeps its delay in 32 bits: a longer one fires at once. */
const MAX_DELAY_MS = 2 ** 31 - 1;
/** A little after the time, so the page has changed when it loads. */
const MARGIN_MS = 1000;
/** On a clock that runs fast the server says "not yet": ask again, ever less often. */
const FIRST_RETRY_MS = 5000;
const LAST_RETRY_MS = 4 * 60_000;

export function refreshDelay(at: number, now: number): number {
  return Math.min(Math.max(at - now + MARGIN_MS, 0), MAX_DELAY_MS);
}

/** Calls `refresh` when the time comes and then until it is stopped. Gives back the stop. */
export function refreshFrom(at: number, refresh: () => void): () => void {
  let retry = FIRST_RETRY_MS;
  let timer: ReturnType<typeof setTimeout>;
  const wait = (delay: number) => {
    timer = setTimeout(() => {
      wait(Math.max(refreshDelay(at, Date.now()), retry));
      if (Date.now() >= at) retry = Math.min(retry * 2, LAST_RETRY_MS);
      refresh();
    }, delay);
  };
  wait(refreshDelay(at, Date.now()));
  return () => clearTimeout(timer);
}

/** Loads the page again when a time comes, e.g. the call opening, so nobody has to. */
export default function RefreshAt({ at }: { at: string }) {
  const router = useRouter();
  // The page leaves this out once the time has come for the server, which stops it.
  useEffect(() => refreshFrom(Date.parse(at), () => router.refresh()), [at, router]);
  return null;
}
