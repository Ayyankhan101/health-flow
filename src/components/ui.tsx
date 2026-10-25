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
          tone === "dark" ? "text-stone-900" : "text-white",
        )}
      >
        Healthflow
      </span>
    </span>
  );
}

const TONES: Record<string, string> = {
  neutral: "bg-stone-100 text-stone-600",
  teal: "bg-teal-50 text-teal-800",
  amber: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  slate: "bg-slate-100 text-slate-600",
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
      <p className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">{value}</p>
      {hint ? <p className="mt-1 text-xs text-stone-500">{hint}</p> : null}
    </div>
  );
}

export function formatDateTime(value: string, locale = "en-GB"): string {
  return new Date(value).toLocaleString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
