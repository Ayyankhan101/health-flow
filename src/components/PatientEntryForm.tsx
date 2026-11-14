"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { extractInvitationToken } from "@/lib/invitation";

export default function PatientEntryForm() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const token = extractInvitationToken(code);
    if (!token) {
      setError("That does not look like an invitation code. Check the link from your clinic.");
      return;
    }

    router.push(`/i/${token}`);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="invitation-code" className="hf-label">
          Invitation code
        </label>
        <input
          id="invitation-code"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Paste your code or the full link"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="hf-field mt-2"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      ) : null}

      <button type="submit" className="hf-btn hf-btn-primary w-full">
        Open my interview
      </button>
    </form>
  );
}
