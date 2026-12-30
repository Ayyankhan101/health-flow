"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** setTimeout keeps its delay in 32 bits: a longer one fires at once. */
const MAX_DELAY_MS = 2 ** 31 - 1;
/** A little after the time, so a clock that runs a bit fast still finds the page changed. */
const MARGIN_MS = 1000;

export function refreshDelay(at: number, now: number): number {
  return Math.min(Math.max(at - now + MARGIN_MS, 0), MAX_DELAY_MS);
}

/** Loads the page again when a time comes, e.g. the call opening, so nobody has to. */
export default function RefreshAt({ at }: { at: string }) {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setTimeout(
      () => router.refresh(),
      refreshDelay(Date.parse(at), Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [at, router]);
  return null;
}
