"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { send } from "./request";

/** Saves something, then loads the page again. `loading` stays true until the page is there. */
export function useChange() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [loading, startLoading] = useTransition();

  async function change(url: string, body: unknown, goTo?: string) {
    setSaving(true);
    // Not inside the transition: a slow save would hold up every other page change.
    await send(url, body);
    startLoading(() => {
      if (goTo) router.push(goTo);
      router.refresh();
    });
    setSaving(false);
  }

  return { loading: saving || loading, change };
}
