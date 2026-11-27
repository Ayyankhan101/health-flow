"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  applyTheme,
  nextTheme,
  resolveTheme,
  storeTheme,
  storedTheme,
  type Theme,
} from "@/lib/theme";

/**
 * Icon-only light/dark toggle shared by the doctor header and the patient
 * shell. No visible text on purpose: patient-facing copy would need all four
 * locales, so the accessible name is an English aria-label only.
 * Initial state matches the first-paint script in layout.tsx; hydration is
 * guarded by starting `null` and resolving in an effect.
 */
export default function ThemeToggle({
  className = "",
  floating = false,
}: {
  className?: string;
  /** Fixed corner button mounted once in the root layout. */
  floating?: boolean;
}) {
  const [theme, setTheme] = useState<Theme | null>(null);
  const pathname = usePathname();

  // Re-read on mount so SSR markup never disagrees with the applied class.
  useEffect(() => {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    setTheme(resolveTheme(storedTheme(window.localStorage), prefersDark));
  }, []);

  function toggle() {
    const target = nextTheme(theme ?? "light");
    setTheme(target);
    applyTheme(document.documentElement, target);
    storeTheme(window.localStorage, target);
  }

  const dark = theme === "dark";

  // The patient interview stays plain: one fewer thing to tap on a small screen.
  if (floating && (pathname === "/i" || pathname.startsWith("/i/"))) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={dark}
      className={[
        "grid place-items-center rounded-full border transition",
        floating
          ? // Phones: lifted well off the bottom edge (clear of the primary buttons and
            // the home indicator) and a little smaller; sm and up: the corner.
            "fixed bottom-[max(5rem,calc(env(safe-area-inset-bottom)_+_4rem))] end-3 z-40 size-10 bg-white/90 shadow-lg backdrop-blur sm:bottom-[max(1rem,env(safe-area-inset-bottom))] sm:end-4 sm:size-11 dark:bg-stone-900/90"
          : "size-9",
        "border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300",
        "hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700",
        "dark:focus-visible:outline-teal-400",
        className,
      ].join(" ")}
    >
      {/* Moon in light mode (invites dark), sun in dark mode (invites light). */}
      {dark ? (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
        </svg>
      )}
    </button>
  );
}
