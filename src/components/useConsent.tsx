"use client";

import { useState } from "react";
import { errorText, translator } from "@/i18n/app";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

/**
 * The patient's permission, asked for on the page that needs it. `given` is what the
 * server knows; `box` is the checkbox to show, or false when nothing is missing.
 */
export function useConsent(
  locale: Locale,
  given: boolean,
  onProblem: (text: string) => void,
) {
  const [agreed, setAgreed] = useState(given);
  const [granted, setGranted] = useState(given);
  const text = translator(locale)("consentLabel");

  /** Records the permission when the box is ticked. False when it is still missing. */
  async function ensure(): Promise<boolean> {
    if (granted) return true;
    if (!agreed) {
      onProblem(errorText(locale, "consent_required"));
      return false;
    }
    const result = await send("/api/consent", { text });
    if (result.ok) setGranted(true);
    else onProblem(errorText(locale, result.code));
    return result.ok;
  }

  /** Asks again when the server refused for a permission that this page still had. */
  function refused(code: string) {
    if (code !== "consent_required") return;
    setGranted(false);
    setAgreed(false);
  }

  const box = !granted && (
    <label className="check consent">
      <input
        type="checkbox"
        checked={agreed}
        onChange={(event) => setAgreed(event.target.checked)}
      />
      <span>{text}</span>
    </label>
  );

  return { ensure, refused, box };
}
