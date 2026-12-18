"use client";

import ApiForm from "./ApiForm";

/** Opens one or more back-to-back times. The fields are Pakistan time. */
export default function SlotForm({ today }: { today: string }) {
  return (
    <ApiForm
      url="/api/doctor/slots"
      submitLabel="Open these times"
      savedLabel="Times opened."
      transform={(data) => ({
        startsAt: `${data.date}T${data.time}:00+05:00`,
        durationMinutes: Number(data.duration),
        count: Number(data.count),
      })}
    >
      <div className="twocol form">
        <label className="field">
          Date
          <input type="date" name="date" min={today} required />
        </label>
        <label className="field">
          First time (PKT)
          <input type="time" name="time" required />
        </label>
        <label className="field">
          Minutes per visit
          <input
            type="number"
            name="duration"
            min={10}
            max={120}
            defaultValue={20}
            required
          />
        </label>
        <label className="field">
          Visits in a row
          <input type="number" name="count" min={1} max={16} defaultValue={1} required />
        </label>
      </div>
    </ApiForm>
  );
}
