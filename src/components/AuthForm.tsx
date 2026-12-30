"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CITIES, errorText, SPECIALTIES, translator } from "@/i18n/app";
import { signInPath } from "@/lib/next-path";
import type { Locale } from "@/packages/clinical-protocol";
import { send } from "./request";

const URLS = {
  signin: "/api/auth/login",
  register: "/api/auth/register",
  join: "/api/auth/register-doctor",
} as const;

/** Sign in, patient registration and (English only) doctor registration. */
export default function AuthForm({
  mode,
  locale,
  next,
}: {
  mode: keyof typeof URLS;
  locale: Locale;
  /** The page the person came from, to return to once signed in. */
  next?: string | null;
}) {
  const shown: Locale = mode === "join" ? "en" : locale;
  const t = translator(shown);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setProblem("");
    const result = await send<{ home: string }>(URLS[mode], { ...data, locale, next });
    if (!result.ok) {
      setProblem(errorText(shown, result.code));
      setBusy(false);
      return;
    }
    router.push(result.data.home);
    router.refresh();
  }

  return (
    <form className="panel stack" onSubmit={submit}>
      {mode === "signin" ? (
        <label className="field">
          {t("emailOrMobile")}
          <input name="identifier" autoComplete="username" required />
        </label>
      ) : (
        <>
          <label className="field">
            {t("fullName")}
            <input name="fullName" autoComplete="name" required />
          </label>
          <div className="twocol form">
            <label className="field">
              {t("email")}
              <input name="email" type="email" autoComplete="email" />
            </label>
            <label className="field">
              {t("mobile")}
              <input
                name="mobile"
                type="tel"
                autoComplete="tel"
                placeholder="03XX XXXXXXX"
              />
            </label>
          </div>
          <p className="small muted">{t("contactHint")}</p>
        </>
      )}
      <label className="field">
        {t("password")}
        <input
          name="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          minLength={mode === "signin" ? undefined : 12}
          required
        />
      </label>
      {mode !== "signin" && <p className="small muted">{t("passwordHint")}</p>}
      {mode === "join" && (
        <>
          <div className="twocol form">
            <label className="field">
              Specialty
              <select name="specialty" required defaultValue="">
                <option value="" disabled>
                  Choose
                </option>
                {SPECIALTIES.map((entry) => (
                  <option key={entry.value} value={entry.value}>
                    {entry.value}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              City
              <input name="city" list="cities" required />
              <datalist id="cities">
                {CITIES.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </label>
            <label className="field">
              Qualifications
              <input name="qualifications" placeholder="MBBS, FCPS" required />
            </label>
            <label className="field">
              PMDC registration number
              <input name="registrationNumber" required />
            </label>
            <label className="field">
              Languages spoken
              <input name="languages" placeholder="Urdu, English, Pashto" required />
            </label>
            <label className="field">
              Years of experience
              <input name="yearsExperience" type="number" min={0} max={70} required />
            </label>
            <label className="field">
              Gender
              <select name="gender" defaultValue="undisclosed">
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
                <option value="undisclosed">Prefer not to say</option>
              </select>
            </label>
          </div>
          <p className="info">
            After registering, upload your verification documents under My profile.
            Patients can book you once an administrator has verified them.
          </p>
        </>
      )}
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy}>
        {busy ? t("working") : mode === "signin" ? t("signIn") : t("register")}
      </button>
      {mode === "signin" ? (
        <Link className="more" href={signInPath(next, "/register")}>
          {t("newHere")}
        </Link>
      ) : (
        <Link className="more" href={signInPath(next)}>
          {t("haveAccount")}
        </Link>
      )}
    </form>
  );
}
