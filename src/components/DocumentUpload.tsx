"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { errorText } from "@/i18n/app";
import { MAX_FILE_BYTES } from "@/lib/file-limits";
import { fileToBase64, send } from "./request";

export default function DocumentUpload() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("file");
    if (!(file instanceof File) || !file.size) return;
    if (file.size > MAX_FILE_BYTES) {
      return setProblem(errorText("en", "document_too_large"));
    }
    setBusy(true);
    setProblem("");
    const result = await send("/api/doctor/documents", {
      filename: file.name,
      contentType: file.type,
      // A file moved since it was chosen cannot be read: the server refuses an empty one.
      data: await fileToBase64(file).catch(() => ""),
    });
    setBusy(false);
    if (!result.ok) return setProblem(errorText("en", result.code));
    form.reset();
    router.refresh();
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        Add a document (PDF, JPG or PNG, 3 MB or smaller)
        <input
          className="file-input"
          type="file"
          name="file"
          accept="application/pdf,image/jpeg,image/png"
          required
        />
      </label>
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="btn alt" disabled={busy}>
        {busy ? "Uploading…" : "Upload"}
      </button>
    </form>
  );
}
