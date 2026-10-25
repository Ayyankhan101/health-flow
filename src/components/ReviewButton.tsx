"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ReviewButton({
  reportId,
  reviewed,
}: {
  reportId: string;
  reviewed: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // The header Badge already shows the reviewed state; there is no further
  // action to offer, so stay out of the way instead of duplicating the label.
  if (reviewed) {
    return null;
  }

  async function review() {
    setBusy(true);
    try {
      await fetch(`/api/clinic/reports/${reportId}/review`, { method: "POST" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={review} disabled={busy} className="hf-btn hf-btn-primary px-4 py-2 text-sm">
      {busy ? "Saving…" : "Mark as reviewed"}
    </button>
  );
}
