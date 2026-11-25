"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Re-reads the server data every few seconds while the page is visible, so a
 * patient waiting for the doctor's go-ahead sees "Join meeting" turn on without
 * reloading. Renders nothing; mount it only while something is being waited for.
 */
export default function AutoRefresh({ everyMs = 20_000 }: { everyMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [router, everyMs]);

  return null;
}
