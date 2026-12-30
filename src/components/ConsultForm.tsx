"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText } from "@/i18n/app";
import type { NoteContent, PrescriptionItem } from "@/lib/server/consultation";
import ActionButton from "./ActionButton";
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
    if (!result.ok) return setProblem(result.code);
    setSaved(message);
    router.refresh();
  }

  const finish = (event: FormEvent) => {
    event.preventDefault();
    void post("finish", { ...fields, prescription: filled }, "Consultation completed.");
  };
  const saveNotes = (event: FormEvent) => {
    event.preventDefault();
    void post("note", fields, "Notes saved.");
  };
  const issue = (event: FormEvent) => {
    event.preventDefault();
    if (filled.length > 0) {
      void post("prescription", { prescription: filled }, "Prescription issued.");
    }
  };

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

  const notesFields = (
    <>
      {area("notes", "Consultation notes", true)}
      {area("assessment", "Assessment (optional)")}
      {area("followUp", "Follow-up (optional)")}
    </>
  );

  const medicines = (
    <>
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
    </>
  );

  const messages = (
    <>
      {problem && <Problem code={problem} />}
      {saved && (
        <p className="success" role="status">
          {saved}
        </p>
      )}
    </>
  );

  // Before the visit is completed one form finishes everything.
  if (!completed) {
    return (
      <form className="stack" onSubmit={finish}>
        {notesFields}
        {medicines}
        {messages}
        <button type="submit" className="btn" disabled={busy}>
          {busy ? "Please wait…" : "Complete the consultation"}
        </button>
      </form>
    );
  }

  // Afterwards the notes and the prescription are corrected apart: Enter in a
  // medicine field must issue the prescription and never send the notes.
  return (
    <div className="stack">
      <form className="stack" onSubmit={saveNotes}>
        {notesFields}
        <button type="submit" className="btn alt" disabled={busy}>
          Save corrected notes
        </button>
      </form>
      <form className="stack" onSubmit={issue}>
        {medicines}
        {messages}
        <PrescriptionAction
          appointmentId={appointmentId}
          filled={filled}
          issued={prescription.length > 0}
          busy={busy}
        />
      </form>
    </div>
  );
}

/** A staff error, and for an ended session a way back in that keeps what was typed. */
export function Problem({ code }: { code: string }) {
  return (
    <p className="error" role="alert">
      {errorText("en", code)}
      {code === "not_signed_in" && (
        <>
          {" "}
          <a href="/signin" target="_blank" rel="noopener noreferrer">
            Sign in again
          </a>{" "}
          (it opens in a new tab, so what you typed stays here).
        </>
      )}
    </p>
  );
}

/** Emptying the list of a prescription that was issued takes it back, after asking. */
export function PrescriptionAction({
  appointmentId,
  filled,
  issued,
  busy,
}: {
  appointmentId: string;
  filled: PrescriptionItem[];
  /** The latest version still holds medicines. */
  issued: boolean;
  busy: boolean;
}) {
  if (filled.length === 0 && issued) {
    return (
      <ActionButton
        url={`/api/appointments/${appointmentId}/prescription`}
        body={{ prescription: [] }}
        ask="Withdraw this prescription? The patient will be told that it was withdrawn."
        className="btn danger"
      >
        Withdraw prescription
      </ActionButton>
    );
  }
  return (
    <button type="submit" className="btn" disabled={busy || filled.length === 0}>
      Issue updated prescription
    </button>
  );
}
