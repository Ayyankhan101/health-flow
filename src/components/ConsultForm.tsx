"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText } from "@/i18n/app";
import type { NoteContent, PrescriptionItem } from "@/lib/server/consultation";
import Icon from "./Icon";
import { send } from "./request";

const BLANK: PrescriptionItem = {
  medicine: "",
  dose: "",
  frequency: "",
  duration: "",
  instructions: "",
};

const FIELDS = [
  ["medicine", "Medicine"],
  ["dose", "Dose"],
  ["frequency", "Frequency"],
  ["duration", "Duration"],
  ["instructions", "Instructions (optional)"],
] as const;

/**
 * Doctor's notes and prescription. Before the visit is completed one button
 * finishes it; afterwards each part is re-issued as a new version.
 */
export default function ConsultForm({
  appointmentId,
  completed,
  note,
  prescription,
}: {
  appointmentId: string;
  completed: boolean;
  note: NoteContent | null;
  prescription: PrescriptionItem[];
}) {
  const router = useRouter();
  const [fields, setFields] = useState<NoteContent>({
    notes: note?.notes ?? "",
    assessment: note?.assessment ?? "",
    followUp: note?.followUp ?? "",
  });
  const [items, setItems] = useState<PrescriptionItem[]>(prescription);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [saved, setSaved] = useState("");

  const url = `/api/appointments/${appointmentId}`;
  const filled = items.filter((item) =>
    Object.values(item).some((value) => value?.trim()),
  );

  async function post(action: string, body: unknown, message: string) {
    setBusy(true);
    setProblem("");
    setSaved("");
    const result = await send(`${url}/${action}`, body);
    setBusy(false);
    if (!result.ok) return setProblem(errorText("en", result.code));
    setSaved(message);
    router.refresh();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (completed) void post("note", fields, "Notes saved.");
    else
      void post("finish", { ...fields, prescription: filled }, "Consultation completed.");
  }

  const area = (key: keyof NoteContent, label: string, required = false) => (
    <label className="field">
      {label}
      <textarea
        maxLength={5000}
        required={required}
        value={fields[key]}
        onChange={(event) => setFields({ ...fields, [key]: event.target.value })}
      />
    </label>
  );

  return (
    <form className="stack" onSubmit={submit}>
      {area("notes", "Consultation notes", true)}
      {area("assessment", "Assessment (optional)")}
      {area("followUp", "Follow-up (optional)")}
      {completed && (
        <button type="submit" className="btn alt" disabled={busy}>
          Save corrected notes
        </button>
      )}

      <h3>Prescription</h3>
      {items.map((item, index) => (
        <div key={index} className="rxrow">
          {FIELDS.map(([key, label]) => (
            <label key={key} className={key === "instructions" ? "field span" : "field"}>
              {label}
              <input
                maxLength={key === "instructions" ? 500 : 200}
                required={key !== "instructions"}
                value={item[key] ?? ""}
                onChange={(event) =>
                  setItems(
                    items.map((other, at) =>
                      at === index ? { ...other, [key]: event.target.value } : other,
                    ),
                  )
                }
              />
            </label>
          ))}
          <button
            type="button"
            className="btn mini outline span"
            onClick={() => setItems(items.filter((_, at) => at !== index))}
          >
            Remove this medicine
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn alt"
        onClick={() => setItems([...items, { ...BLANK }])}
      >
        <Icon name="file" />
        Add a medicine
      </button>

      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      {saved && (
        <p className="success" role="status">
          {saved}
        </p>
      )}
      {completed ? (
        <button
          type="button"
          className="btn"
          disabled={busy || filled.length === 0}
          onClick={() =>
            post("prescription", { prescription: filled }, "Prescription issued.")
          }
        >
          Issue updated prescription
        </button>
      ) : (
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Please wait…" : "Complete the consultation"}
        </button>
      )}
    </form>
  );
}
