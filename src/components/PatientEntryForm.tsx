"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { extractInvitationToken } from "@/lib/invitation";
import { Alert } from "@/components/ui";

export interface PatientEntryCopy {
  label: string;
  placeholder: string;
  open: string;
  badCode: string;
}

export default function PatientEntryForm({ copy }: { copy: PatientEntryCopy }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const token = extractInvitationToken(code);
    if (!token) {
      setError(copy.badCode);
      return;
    }

    router.push(`/i/${token}`);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="invitation-code" className="hf-label">
          {copy.label}
        </label>
        <input
          id="invitation-code"
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder={copy.placeholder}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          className="hf-field mt-2"
        />
      </div>

      {error ? <Alert>{error}</Alert> : null}

      <button type="submit" className="hf-btn hf-btn-primary hf-btn-block">
        {copy.open}
      </button>
    </form>
  );
}
