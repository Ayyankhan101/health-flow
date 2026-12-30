"use client";

import { useEffect, useState } from "react";
import ProblemScreen from "@/components/ProblemScreen";
import type { Role } from "@/db/schema";
import { errorText, translator } from "@/i18n/app";
import { localeOfPage } from "@/i18n/locale";
import type { Locale } from "@/packages/clinical-protocol";

/**
 * A page that failed. It never shows the error: what went wrong can name a person or a
 * query. It cannot ask the server who is reading, so it takes the language and the role
 * from the page around it, which the layout set.
 */
export default function PageError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<Locale>("en");
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => {
    setLocale(localeOfPage(document.documentElement.lang));
    const named = document.body.dataset.role;
    setRole(
      named === "patient" || named === "doctor" || named === "admin" ? named : null,
    );
  }, []);

  const staff = role === "doctor" || role === "admin";
  const shown: Locale = staff ? "en" : locale;
  return (
    <ProblemScreen message={errorText(shown, "server_error")} locale={locale} role={role}>
      <button type="button" className="btn" onClick={reset}>
        {translator(shown)("tryAgain")}
      </button>
    </ProblemScreen>
  );
}
