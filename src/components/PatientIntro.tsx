"use client";

import { useEffect, useState } from "react";
import type { PatientCopy } from "@/i18n/patient";

/**
 * Per-browser memory for a link visitor who has no account: shown on a first
 * visit, remembered after the patient finishes or skips, and reopenable from
 * a link at the bottom of the consent card.
 */
const STORAGE_KEY = "hf-intro-v1";

export default function PatientIntro({ copy }: { copy: PatientCopy }) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  // Nothing renders until the browser has been asked whether it is a first
  // visit, so a returning patient never sees the dialog flash up.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setOpen(window.localStorage.getItem(STORAGE_KEY) !== "1");
    setMounted(true);
  }, []);

  function dismiss() {
    window.localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  }

  if (!mounted) return null;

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
            <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-400">
              {current.body}
            </p>

            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full px-3 py-2 text-sm text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 hover:text-stone-900 dark:hover:text-stone-100"
              >
                {copy.introSkip}
              </button>
              <button
                type="button"
                onClick={isLast ? dismiss : () => setStep((current2) => current2 + 1)}
                className="hf-btn hf-btn-sm hf-btn-primary ms-auto"
              >
                {isLast ? copy.introDone : copy.introNext}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mounted && !open ? (
        <button
          type="button"
          onClick={() => {
            setStep(0);
            setOpen(true);
          }}
          className="mt-6 text-sm text-teal-800 dark:text-teal-300 underline underline-offset-4 hover:text-teal-900 dark:hover:text-teal-200"
        >
          {copy.introOpen}
        </button>
      ) : null}
    </>
  );
}
