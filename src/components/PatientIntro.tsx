"use client";

import { useState } from "react";
import type { PatientCopy } from "@/i18n/patient";

/**
 * The three-step "how this works" explainer. It never opens by itself: a first
 * visit used to put a popup over the consent card, which is one more thing a
 * patient with little phone experience has to dismiss before reading anything.
 * It opens only when the patient taps the link at the bottom of the card.
 */
export default function PatientIntro({ copy }: { copy: PatientCopy }) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);

  const steps = copy.introSteps;
  const current = steps[Math.min(step, steps.length - 1)];
  const isLast = step >= steps.length - 1;

  return (
    <>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={current.title}
            className="hf-card max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto p-6"
          >
            <p className="hf-label">
              {step + 1} / {steps.length}
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              {current.title}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-stone-600 dark:text-stone-400">
              {current.body}
            </p>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-12 rounded-full px-4 text-base text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100"
              >
                {copy.introSkip}
              </button>
              <button
                type="button"
                onClick={
                  isLast ? () => setOpen(false) : () => setStep((index) => index + 1)
                }
                className="hf-btn hf-btn-primary ms-auto"
              >
                {isLast ? copy.introDone : copy.introNext}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setStep(0);
            setOpen(true);
          }}
          className="mt-6 min-h-12 text-base text-teal-800 dark:text-teal-300 underline underline-offset-4 hover:text-teal-900 dark:hover:text-teal-200"
        >
          {copy.introOpen}
        </button>
      )}
    </>
  );
}
