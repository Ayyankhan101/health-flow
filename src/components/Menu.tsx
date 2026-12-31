"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** A button that opens a small panel; closes on Escape, outside click or choice. */
export default function Menu({
  trigger,
  label,
  className = "",
  id,
  onOpen,
  children,
}: {
  trigger: ReactNode;
  label: string;
  className?: string;
  id?: string;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Once opened the panel is hidden, not removed: its links still show that a page is loading.
  const [opened, setOpened] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div className="menu" ref={root}>
      <button
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => {
          if (!open) onOpen?.();
          setOpened(true);
          setOpen(!open);
        }}
      >
        {trigger}
      </button>
      {opened && (
        <div className="dropdown" id={id} hidden={!open} onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}
