import {
  appointmentSteps,
  type StepInput,
  type StepKey,
  type StepState,
} from "@/lib/appointment-steps";
import { patientCopy } from "@/i18n/patient";
import type { Locale } from "@/packages/clinical-protocol";
import { cx } from "@/components/ui-styles";

const BAR: Record<StepState, string> = {
  done: "bg-teal-800 dark:bg-teal-400",
  current: "bg-teal-800/40 dark:bg-teal-400/40",
  todo: "bg-stone-200 dark:bg-stone-700",
  unavailable: "bg-stone-100 dark:bg-stone-800",
};

const LABEL: Record<StepState, string> = {
  done: "font-medium text-stone-700 dark:text-stone-300",
  current: "font-semibold text-stone-900 dark:text-stone-100",
  todo: "font-medium text-stone-600 dark:text-stone-400",
  unavailable: "font-medium text-stone-500 line-through dark:text-stone-500",
};

/**
 * The four-step path of one appointment, as a segmented bar with labels. The
 * state of each step comes from `appointmentSteps`; the screen-reader text
 * says it in words, so colour is never the only signal.
 */
export default function AppointmentSteps({
  locale,
  ...input
}: StepInput & { locale: Locale }) {
  const copy = patientCopy(locale);
  const names: Record<StepKey, string> = {
    booked: copy.stepBooked,
    interview: copy.stepInterview,
    payment: copy.stepPayment,
    meeting: copy.stepMeeting,
  };
  const stateWords: Record<StepState, string | null> = {
    done: copy.stepStateDone,
    current: copy.stepStateCurrent,
    todo: null,
    unavailable: copy.stepStateUnavailable,
  };

  return (
    <ol aria-label={copy.stepsLabel} className="mt-4 grid grid-cols-4 gap-1.5">
      {appointmentSteps(input).map((step) => (
        <li key={step.key} className="min-w-0">
          <span
            aria-hidden="true"
            className={cx("block h-1.5 rounded-full", BAR[step.state])}
          />
          <span className={cx("mt-2 block text-xs leading-tight", LABEL[step.state])}>
            {names[step.key]}
            {stateWords[step.state] ? (
              <span className="sr-only"> ({stateWords[step.state]})</span>
            ) : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
