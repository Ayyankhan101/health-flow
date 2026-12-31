"use client";

import NextLink, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";
import { createPortal } from "react-dom";

/**
 * As a popover the bar lies above an open window too; an older browser shows it without.
 * Kept outside the component, so that it runs once for each bar and not at every drawing.
 */
const showOnTop = (bar: HTMLElement | null) => bar?.showPopover?.();

/** A thin line at the top of the screen while the next page is on its way. */
export function LoadingBar() {
  return createPortal(
    <div className="page-loading" aria-hidden="true" popover="manual" ref={showOnTop} />,
    // On the body: inside a card it would be cut off, and move with the card.
    document.body,
  );
}

function WhilePending() {
  return useLinkStatus().pending ? <LoadingBar /> : null;
}

/** The link to use everywhere: pages come from the server, so a tap needs a sign at once. */
export default function Link({ children, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink {...props}>
      {children}
      <WhilePending />
    </NextLink>
  );
}
