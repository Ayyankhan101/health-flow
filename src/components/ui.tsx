import type { ReactNode } from "react";

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function Wordmark({ tone = "dark" }: { tone?: "dark" | "light" }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden
        className={cx(
          "grid size-9 place-items-center rounded-2xl text-base font-semibold",
          tone === "dark" ? "bg-teal-800 text-white" : "bg-white/15 text-white",
        )}
      >
        H
      </span>
      <span
        className={cx(
          "text-lg font-semibold tracking-tight",
          tone === "dark" ? "text-stone-900 dark:text-stone-100" : "text-white",
        )}
      >
        Healthflow
      </span>
    </span>
  );
}

const TONES: Record<string, string> = {
  neutral: "bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400",
  teal: "bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300",
  amber: "bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300",
  red: "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400",
  slate: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300",
};

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: keyof typeof TONES | string;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium",
        TONES[tone] ?? TONES.neutral,
      )}
    >
      {children}
    </span>
  );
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
      <p className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">{value}</p>
      {hint ? <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{hint}</p> : null}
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

export function formatMoney(amountMinor: number, currency: string, locale = "en"): string {
  const tag = locale === "roman_ur" ? "en-GB" : locale;
  try {
    return new Intl.NumberFormat(tag, { style: "currency", currency }).format(amountMinor / 100);
  } catch {
    // An unparseable locale tag or currency must never crash the checkout:
    // show the raw money instead.
    return `${currency} ${(amountMinor / 100).toFixed(2)}`;
  }
}
