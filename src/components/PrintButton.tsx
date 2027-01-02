"use client";

import { useEffect, useRef } from "react";

type Events = Pick<Window, "addEventListener" | "removeEventListener">;

/**
 * A closed summary prints closed, so the printed record would leave out what it holds.
 * Opens every one while the page prints, whoever starts it, and shuts again those it
 * opened. Returns `open` for a caller that prints itself, and `stop` to let go.
 */
export function openSummariesWhilePrinting(events: Events, root: ParentNode) {
  let opened: HTMLDetailsElement[] = [];
  const open = () => {
    const closed = [...root.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
    for (const summary of closed) summary.open = true;
    opened.push(...closed);
  };
  const close = () => {
    for (const summary of opened) summary.open = false;
    opened = [];
  };
  events.addEventListener("beforeprint", open);
  events.addEventListener("afterprint", close);
  return {
    open,
    stop() {
      events.removeEventListener("beforeprint", open);
      events.removeEventListener("afterprint", close);
    },
  };
}

function usePrinting() {
  const printing = useRef<ReturnType<typeof openSummariesWhilePrinting> | null>(null);
  // Also covers the browser's own print command, which never goes through the button.
  useEffect(() => {
    printing.current = openSummariesWhilePrinting(window, document);
    // The logo on paper is hidden on screen, so nothing else fetches it before the print starts.
    const logo = document.querySelector<HTMLImageElement>(".print-logo");
    if (logo) logo.loading = "eager";
    return () => printing.current?.stop();
  }, []);
  return printing;
}

/** For a page with closed parts and no button of its own to print it. */
export function OpenWhilePrinting() {
  usePrinting();
  return null;
}

export default function PrintButton({ label }: { label: string }) {
  const printing = usePrinting();
  return (
    <button
      type="button"
      className="btn outline noprint"
      onClick={() => {
        // Some browsers send no beforeprint for window.print().
        printing.current?.open();
        window.print();
      }}
    >
      {label}
    </button>
  );
}
