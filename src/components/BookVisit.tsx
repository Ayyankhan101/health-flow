"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { errorText, translator } from "@/i18n/app";
import { signInPath } from "@/lib/next-path";
import { addClinicDays, clinicClock, clinicDayKey, formatClinicDay } from "@/lib/time";
import type { Locale } from "@/packages/clinical-protocol";
import Icon from "./Icon";
import Link, { LoadingBar } from "./Link";
import Modal from "./Modal";
import { send } from "./request";

interface Times {
  slots: { id: string; startsAt: string }[];
  signedInAs: "patient" | "doctor" | "admin" | null;
}

/**
 * The time picker: books a new appointment, then goes straight to the symptom
 * questions, or moves one when `appointmentId` is given.
 */
export default function BookVisit({
  doctorId,
  doctorName,
  locale,
  appointmentId,
  className = "btn",
}: {
  doctorId: string;
  doctorName: string;
  locale: Locale;
  appointmentId?: string;
  className?: string;
}) {
  const t = translator(locale);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [times, setTimes] = useState<Times | null>(null);
  const [week, setWeek] = useState(0);
  const [day, setDay] = useState("");
  const [slot, setSlot] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const [loading, startLoading] = useTransition();

  const moving = appointmentId !== undefined;
  const label = moving ? t("reschedule") : t("bookVisit");

  async function load() {
    const result = await send<Times>(`/api/doctors/${doctorId}/slots`, undefined, "GET");
    if (!result.ok) return setProblem(errorText(locale, result.code));
    setTimes(result.data);
    const first = result.data.slots[0];
    if (!first) return;
    const firstDay = clinicDayKey(first.startsAt);
    const today = clinicDayKey(new Date());
    const offset = Math.round((Date.parse(firstDay) - Date.parse(today)) / 86_400_000);
    setWeek(Math.max(0, Math.floor(offset / 7)));
    setDay(firstDay);
  }

  function start() {
    setOpen(true);
    setDone(false);
    setProblem("");
    setSlot("");
    void load();
  }

  function close() {
    setOpen(false);
    if (done) startLoading(() => router.refresh());
  }

  async function confirm() {
    setBusy(true);
    setProblem("");
    if (moving) {
      const result = await send(`/api/appointments/${appointmentId}/reschedule`, {
        slotId: slot,
      });
      setBusy(false);
      if (result.ok) return setDone(true);
      setProblem(errorText(locale, result.code));
      setSlot("");
      void load();
      return;
    }
    const result = await send<{ id: string }>("/api/appointments", { slotId: slot });
    if (result.ok) {
      // Stay busy until the page changes, so the booking cannot be sent twice.
      router.push(`/intake?appointment=${result.data.id}`);
      return;
    }
    setBusy(false);
    setProblem(errorText(locale, result.code));
    setSlot("");
    void load();
  }

  const today = clinicDayKey(new Date());
  const days = Array.from({ length: 7 }, (_, index) =>
    addClinicDays(today, week * 7 + index),
  );
  const open_ = new Set(times?.slots.map((entry) => clinicDayKey(entry.startsAt)));
  const ofDay =
    times?.slots.filter((entry) => clinicDayKey(entry.startsAt) === day) ?? [];
  const lastDay = times?.slots.length
    ? clinicDayKey(times.slots.at(-1)!.startsAt)
    : today;

  return (
    <>
      <button type="button" className={className} onClick={start}>
        {label}
      </button>
      {loading && <LoadingBar />}
      {open && (
        <Modal title={t("chooseTime")} closeLabel={t("close")} onClose={close}>
          <h3>{doctorName}</h3>
          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}
          {done ? (
            <>
              <p className="success" role="status">
                {t("booked")}
              </p>
              <button type="button" className="btn" onClick={close}>
                {t("navAppointments")}
              </button>
            </>
          ) : !times ? (
            !problem && <p className="muted">{t("working")}</p>
          ) : times.slots.length === 0 ? (
            <p className="quiet">{t("noOpenTimes")}</p>
          ) : (
            <>
              <div className="spread">
                <b>
                  {formatClinicDay(days[0]!, locale, { month: "long", year: "numeric" })}
                </b>
                <span className="small muted">{t("pakistanTime")}</span>
              </div>
              <div className="days">
                {days.map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={key === day ? "on" : ""}
                    disabled={!open_.has(key)}
                    aria-pressed={key === day}
                    onClick={() => {
                      setDay(key);
                      setSlot("");
                    }}
                  >
                    <span>{formatClinicDay(key, locale, { weekday: "short" })}</span>
                    <b>{formatClinicDay(key, locale, { day: "numeric" })}</b>
                  </button>
                ))}
              </div>
              <div className="spread">
                <button
                  type="button"
                  className="btn mini outline"
                  disabled={week === 0}
                  onClick={() => setWeek(week - 1)}
                >
                  {t("earlier")}
                </button>
                <button
                  type="button"
                  className="btn mini outline"
                  disabled={lastDay <= days[6]!}
                  onClick={() => setWeek(week + 1)}
                >
                  {t("later")}
                </button>
              </div>
              {days.includes(day) && (
                <div className="slots">
                  {ofDay.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={entry.id === slot ? "on" : ""}
                      aria-pressed={entry.id === slot}
                      onClick={() => setSlot(entry.id)}
                    >
                      {clinicClock(entry.startsAt, locale)}
                    </button>
                  ))}
                </div>
              )}
              <p className="quiet row">
                <Icon name="video" />
                {t("serviceVideo")}
              </p>
              <ConfirmBooking
                signedInAs={times.signedInAs}
                doctorId={doctorId}
                locale={locale}
                ready={Boolean(slot)}
                busy={busy}
                moving={moving}
                onConfirm={confirm}
              />
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/** The last step of the picker: sign in first, or confirm, or why only a patient may. */
export function ConfirmBooking({
  signedInAs,
  doctorId,
  locale,
  ready,
  busy,
  moving,
  onConfirm,
}: {
  signedInAs: Times["signedInAs"];
  doctorId: string;
  locale: Locale;
  /** A time is chosen. */
  ready: boolean;
  busy: boolean;
  moving: boolean;
  onConfirm: () => void;
}) {
  const t = translator(locale);
  if (signedInAs === null) {
    return (
      <Link className="btn" href={signInPath(`/doctors/${doctorId}`)}>
        {t("signInToBook")}
      </Link>
    );
  }
  return (
    <>
      {signedInAs !== "patient" && <p className="quiet">{t("onlyPatientsBook")}</p>}
      <button
        type="button"
        className="btn"
        disabled={!ready || busy || signedInAs !== "patient"}
        onClick={onConfirm}
      >
        {busy ? t("working") : moving ? t("confirmNewTime") : t("confirmBooking")}
      </button>
    </>
  );
}
