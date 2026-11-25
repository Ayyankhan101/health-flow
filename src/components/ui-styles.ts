/**
 * Class builders behind the shared UI primitives. Kept free of JSX so they can
 * be unit-tested in vitest's node environment; `ui.tsx` renders with them.
 */

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

const ALERT_BASE =
  "rounded-panel bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-400";

/** The one boxed error banner. Callers add spacing/width only. */
export function alertClasses(extra?: string): string {
  return cx(ALERT_BASE, extra);
}

export type WordmarkTone = "dark" | "light" | "landing";
export type WordmarkSize = "sm" | "md" | "lg";

const WORDMARK_TILE_SIZES: Record<WordmarkSize, string> = {
  sm: "size-8 rounded-xl text-sm",
  md: "size-9 rounded-2xl text-base",
  lg: "size-10 rounded-2xl text-base",
};

const WORDMARK_TILE_TONES: Record<WordmarkTone, string> = {
  dark: "bg-teal-800 font-semibold text-white",
  light: "bg-white/15 font-semibold text-white",
  landing: "bg-[#0cff81] font-extrabold text-[#04220f]",
};

const WORDMARK_TEXT_SIZES: Record<WordmarkSize, string> = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-lg",
};

const WORDMARK_TEXT_TONES: Record<WordmarkTone, string> = {
  dark: "font-semibold text-stone-900 dark:text-stone-100",
  light: "font-semibold text-white",
  landing: "font-bold text-white",
};

/** The "H" tile of the Healthflow wordmark. */
export function wordmarkTileClasses(
  tone: WordmarkTone = "dark",
  size: WordmarkSize = "md",
): string {
  return cx(
    "grid place-items-center",
    WORDMARK_TILE_SIZES[size],
    WORDMARK_TILE_TONES[tone],
  );
}

export function wordmarkTextClasses(
  tone: WordmarkTone = "dark",
  size: WordmarkSize = "md",
): string {
  return cx("tracking-tight", WORDMARK_TEXT_SIZES[size], WORDMARK_TEXT_TONES[tone]);
}

export const BADGE_TONES = {
  neutral: "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400",
  teal: "bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300",
  amber: "bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300",
  green: "bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300",
  red: "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400",
  slate: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
} as const;

export type BadgeTone = keyof typeof BADGE_TONES;
export type BadgeSize = "sm" | "md";

const BADGE_SIZES: Record<BadgeSize, string> = {
  md: "px-2.5 py-1 text-xs",
  sm: "px-2 py-0.5 text-xs",
};

/** Single chip scale: `md` for list/header chips, `sm` for dense rows. */
export function badgeClasses(tone: string = "neutral", size: BadgeSize = "md"): string {
  const toneClasses =
    (BADGE_TONES as Record<string, string>)[tone] ?? BADGE_TONES.neutral;
  return cx(
    "inline-flex items-center gap-1 rounded-full font-medium",
    BADGE_SIZES[size],
    toneClasses,
  );
}
