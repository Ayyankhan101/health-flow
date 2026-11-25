"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";

export interface TourStep {
  /** Element to spotlight; a step without one is shown over a plain backdrop. */
  selector?: string;
  title: string;
  body: string;
}

/**
 * The clinic side is English throughout (doctor-facing UI, not patient copy),
 * so these strings carry no locale variants.
 *
 * Selectors resolve against `data-tour` hooks in the dashboard and header; a
 * step whose target is not on the current page is skipped rather than pointed
 * at nothing, which is what lets the header button replay the tour anywhere.
 */
export const CLINIC_TOUR_STEPS: TourStep[] = [
  {
    title: "Welcome to Healthflow",
    body: "A quick tour of your clinic dashboard. You can run it again at any time from Tour in the header.",
  },
  {
    selector: '[data-tour="stats"]',
    title: "Your day at a glance",
    body: "Reports ready are interviews you can open now. Interviews open are invited or in progress. Escalated means a red flag fired and the patient was routed to emergency care.",
  },
  {
    selector: '[data-tour="appointments"]',
    title: "Your appointment list",
    body: "Each row is one patient. The badge shows where the interview has got to: link sent, in progress, report ready, stopped early or escalated.",
  },
  {
    selector: '[data-tour="new-appointment"]',
    title: "Create an appointment",
    body: "This issues a single-use interview link for the patient. When they finish, their report appears on the row you created.",
  },
  {
    selector: '[data-tour="nav-metrics"]',
    title: "Pilot metrics",
    body: "Once the pilot is running, this page shows the interview funnel, how many items are verified, and the corrections doctors have made.",
  },
];

const CARD_GAP = 16;
const HIGHLIGHT_PADDING = 8;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * A dependency-free coach-mark tour: the spotlight is a ring whose huge
 * box-shadow darkens everything except the element being explained, and the
 * card parks below it (or above, when the viewport bottom would clip it).
 *
 * The overlay is portalled to `document.body`. The clinic header wears a
 * `backdrop-blur`, and any ancestor with a `backdrop-filter` (like a
 * `transform` or `filter`) becomes the containing block for its `fixed`
 * descendants — which would shrink this whole tour to the header's 68px and
 * resolve `bottom` against the wrong edge.
 */
export default function DoctorTour({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState<Box | null>(null);
  const [cardStyle, setCardStyle] = useState<CSSProperties | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = steps[index];
  const isLast = index === steps.length - 1;

  const measure = useCallback(() => {
    if (!open || !step) return;

    const width = Math.min(384, window.innerWidth - 32);
    const element = step.selector
      ? document.querySelector<HTMLElement>(step.selector)
      : null;

    if (!element) {
      setTarget(null);
      setCardStyle({
        width,
        left: Math.max(16, (window.innerWidth - width) / 2),
        bottom: "max(24px, env(safe-area-inset-bottom))",
      });
      return;
    }

    const rect = element.getBoundingClientRect();
    setTarget({
      top: rect.top - HIGHLIGHT_PADDING,
      left: rect.left - HIGHLIGHT_PADDING,
      width: rect.width + HIGHLIGHT_PADDING * 2,
      height: rect.height + HIGHLIGHT_PADDING * 2,
    });

    const cardHeight = cardRef.current?.offsetHeight ?? 200;
    const left = Math.min(
      Math.max(16, rect.left + rect.width / 2 - width / 2),
      Math.max(16, window.innerWidth - width - 16),
    );
    const belowTop = rect.bottom + HIGHLIGHT_PADDING + CARD_GAP;
    const top =
      belowTop + cardHeight > window.innerHeight - 16
        ? Math.max(16, rect.top - HIGHLIGHT_PADDING - CARD_GAP - cardHeight)
        : belowTop;

    setCardStyle({ width, top, left });
  }, [open, step]);

  // Entering the tour: keep only the steps whose target exists on this page.
  useEffect(() => {
    if (!open) return;
    setSteps(
      CLINIC_TOUR_STEPS.filter(
        (entry) => !entry.selector || document.querySelector(entry.selector),
      ),
    );
    setIndex(0);
  }, [open]);

  useLayoutEffect(() => {
    measure();
  }, [measure, index]);

  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
  }, [open, index]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onDismiss]);

  if (!open || !step) return null;

  const overlay = (
    <>
      {target ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-50 rounded-2xl ring-2 ring-teal-300 transition-all duration-200"
          style={{
            top: target.top,
            left: target.left,
            width: target.width,
            height: target.height,
            boxShadow: "0 0 0 100vmax rgba(15, 23, 42, 0.6)",
          }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 z-50 bg-stone-900/60" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={step.title}
        tabIndex={-1}
        className="pointer-events-auto fixed z-[60] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 p-5 shadow-2xl outline-none"
        style={
          cardStyle ?? {
            width: "min(384px, calc(100vw - 2rem))",
            top: "50%",
            left: "50%",
          }
        }
      >
        <p className="text-xs font-medium text-teal-800 dark:text-teal-300">
          Step {index + 1} of {steps.length}
        </p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-100">
          {step.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
          {step.body}
        </p>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-full px-3 py-2 text-sm text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100"
          >
            Skip tour
          </button>
          {isLast ? null : (
            <button
              type="button"
              onClick={() => setIndex((current) => current + 1)}
              className="hf-btn hf-btn-sm hf-btn-primary ms-auto"
            >
              Next
            </button>
          )}
          {isLast ? (
            <button
              type="button"
              onClick={onDismiss}
              className="hf-btn hf-btn-sm hf-btn-primary ms-auto"
            >
              Finish tour
            </button>
          ) : null}
        </div>
      </div>
    </>
  );

  return createPortal(overlay, document.body);
}
