"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/packages/clinical-protocol";
import { authErrorCopy, interpolate, patientCopy } from "@/i18n/patient";
import { Alert } from "@/components/ui";

type Mode = "login" | "signup" | "verify";

/**
 * One form for all three auth screens. Server errors arrive as stable codes
 * and are turned into the caller's locale here (see authErrorCopy) — the
 * server never sends a sentence that would have to be translated on the fly.
 */
export default function PatientAuthForm({
  mode,
  locale,
  email,
  verifiedNotice = false,
}: {
  mode: Mode;
  locale: Locale;
  /** Pre-filled on the verify screen (carried in the query string). */
  email?: string;
  /** Shown when the patient lands here after confirming their address. */
  verifiedNotice?: boolean;
}) {
  const router = useRouter();
  const copy = patientCopy(locale);

  const [name, setName] = useState("");
  const [inputEmail, setInputEmail] = useState(email ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(
    verifiedNotice ? copy.authVerified : null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function fail(unknown: boolean, code?: string) {
    setError(unknown ? copy.errNetwork : authErrorCopy(locale, code ?? ""));
  }

  async function post(
    path: string,
    body: unknown,
  ): Promise<{ verified?: boolean } | null> {
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as { error?: string; verified?: boolean };
      if (!response.ok) {
        fail(false, data.error);
        return null;
      }
      return data;
    } catch {
      fail(true);
      return null;
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "login") {
        if (await post("/api/patient/login", { email: inputEmail, password })) {
          router.replace("/patient");
          router.refresh();
          return;
        }
      }

      if (mode === "signup") {
        const created = await post("/api/patient/signup", {
          name,
          email: inputEmail,
          password,
        });
        if (created) {
          if (created.verified) {
            // Verification is switched off on this deployment: already signed in.
            router.replace("/patient");
            router.refresh();
            return;
          }
          const params = new URLSearchParams({ email: inputEmail, lang: locale });
          router.replace(`/patient/verify?${params.toString()}`);
          return;
        }
      }

      if (mode === "verify") {
        if (await post("/api/patient/verify", { email: email ?? inputEmail, code })) {
          const params = new URLSearchParams({ verified: "1", lang: locale });
          router.replace(`/patient/login?${params.toString()}`);
          return;
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (await post("/api/patient/resend", { email: email ?? inputEmail })) {
        setNotice(copy.authResendSent);
      }
    } finally {
      setBusy(false);
    }
  }

  const busyLabel =
    mode === "login"
      ? copy.authSignInLabel
      : mode === "signup"
        ? copy.authSignUpLabel
        : copy.authVerifyLabel;

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <Alert>{error}</Alert> : null}
      {notice ? (
        <p
          role="status"
          className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-800 dark:bg-teal-950 dark:text-teal-300"
        >
          {notice}
        </p>
      ) : null}

      {mode === "signup" ? (
        <div>
          <label htmlFor="name" className="hf-label">
            {copy.authNameLabel}
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="hf-field mt-2"
            required
          />
        </div>
      ) : null}

      {mode === "verify" && email ? (
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {interpolate(copy.authCodeSent, { email })}
        </p>
      ) : (
        <div>
          <label htmlFor="email" className="hf-label">
            {copy.authEmailLabel}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            value={inputEmail}
            onChange={(event) => setInputEmail(event.target.value)}
            className="hf-field mt-2"
            required
          />
        </div>
      )}

      {mode === "verify" ? (
        <div>
          <label htmlFor="code" className="hf-label">
            {copy.authVerifyLabel}
          </label>
          <input
            id="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            className="hf-field mt-2 tracking-[0.4em]"
            placeholder="000000"
            required
          />
        </div>
      ) : (
        <div>
          <label htmlFor="password" className="hf-label">
            {copy.authPasswordLabel}
          </label>
          <div className="relative mt-2">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="hf-field pe-12"
              minLength={mode === "signup" ? 12 : undefined}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? copy.authHidePassword : copy.authShowPassword}
              aria-pressed={showPassword}
              className="absolute inset-y-0 end-2 my-auto grid size-9 place-items-center rounded-full text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              <svg
                aria-hidden
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {showPassword ? (
                  <>
                    <path d="M3 3l18 18" />
                    <path d="M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 4.5 10 6-0.5 0.8-1.6 2.2-3.2 3.4M6.2 7.6C4.1 9 2.7 10.9 2 12c1 1.5 5 6 10 6 1.4 0 2.7-0.4 3.9-0.9" />
                    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                  </>
                ) : (
                  <>
                    <path d="M2 12c1-1.5 5-6 10-6s9 4.5 10 6c-1 1.5-5 6-10 6S3 13.5 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </>
                )}
              </svg>
            </button>
          </div>
          {mode === "signup" ? (
            <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400">
              {copy.authPasswordHint}
            </p>
          ) : null}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        aria-busy={busy}
        className="hf-btn hf-btn-primary hf-btn-block"
      >
        {busy ? "…" : busyLabel}
      </button>

      {mode === "verify" ? (
        <button
          type="button"
          onClick={resend}
          disabled={busy}
          className="w-full text-center text-sm font-semibold text-teal-700 hover:underline dark:text-teal-400"
        >
          {copy.authResendLabel}
        </button>
      ) : null}
    </form>
  );
}
