import type { ReactNode } from "react";
import {
  alertClasses,
  badgeClasses,
  cx,
  wordmarkTextClasses,
  wordmarkTileClasses,
  type BadgeSize,
  type WordmarkSize,
  type WordmarkTone,
} from "@/components/ui-styles";

export { cx };

/**
 * The one Healthflow wordmark. `dark` is for light surfaces, `light` for tinted
 * bands, `landing` for the petrol marketing page. `iconOnly` renders just the
 * "H" tile (used above a page heading).
 */
export function Wordmark({
  tone = "dark",
  size = "md",
  iconOnly = false,
}: {
  tone?: WordmarkTone;
  size?: WordmarkSize;
  iconOnly?: boolean;
}) {
  const tile = (
    <span aria-hidden className={wordmarkTileClasses(tone, size)}>
      H
    </span>
  );
  if (iconOnly) return tile;
  return (
    <span className="inline-flex items-center gap-2">
      {tile}
      <span className={wordmarkTextClasses(tone, size)}>
        {tone === "landing" ? (
          <>
            Health<span className="text-[#0cff81]">flow</span>
          </>
        ) : (
          "Healthflow"
        )}
      </span>
    </span>
  );
}

/**
 * The one error banner. Renders `<p role="alert">`: the e2e suite selects that
 * exact element, and an error must be announced to assistive tech on insert.
 * `className` is for spacing and width only (`mt-3`, `w-full`).
 */
export function Alert({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p role="alert" className={alertClasses(className)}>
      {children}
    </p>
  );
}

export function Badge({
  children,
  tone = "neutral",
  size = "md",
}: {
  children: ReactNode;
  tone?: string;
  size?: BadgeSize;
}) {
  return <span className={badgeClasses(tone, size)}>{children}</span>;
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="hf-card p-5">
      <p className="hf-label">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function formatDateTime(value: string, locale = "en-GB"): string {
  // `roman_ur` is a product locale, not a BCP-47 tag: Intl cannot parse it, so
  // it renders in English date style rather than throwing or falling back
  // silently to something odd.
  const tag = locale === "roman_ur" ? "en-GB" : locale;
  return new Date(value).toLocaleString(tag, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatMoney(
  amountMinor: number,
  currency: string,
  locale = "en",
): string {
  const tag = locale === "roman_ur" ? "en-GB" : locale;
  try {
    return new Intl.NumberFormat(tag, { style: "currency", currency }).format(
      amountMinor / 100,
    );
  } catch {
    // An unparseable locale tag or currency must never crash the checkout:
    // show the raw money instead.
    return `${currency} ${(amountMinor / 100).toFixed(2)}`;
  }
}
