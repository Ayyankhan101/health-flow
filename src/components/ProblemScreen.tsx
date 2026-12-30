import Link from "next/link";
import type { Role } from "@/db/schema";
import { translator } from "@/i18n/app";
import { isRtl, type Locale } from "@/packages/clinical-protocol";
import type { ReactNode } from "react";

/**
 * What a person reads when a page is missing or has failed: one sentence and the ways
 * on. A patient has their language, right to left where it is written so. Doctors and
 * admins read English, as everywhere else, and go to their own first page.
 */
export default function ProblemScreen({
  message,
  locale,
  role,
  children,
}: {
  message: string;
  locale: Locale;
  role: Role | null;
  /** Something to do before the ways on, such as trying again. */
  children?: ReactNode;
}) {
  const staff = role === "doctor" || role === "admin";
  const shown: Locale = staff ? "en" : locale;
  const t = translator(shown);
  const ways: [string, string][] =
    role === "doctor"
      ? [["/dashboard", "Dashboard"]]
      : role === "admin"
        ? [["/admin", "Overview"]]
        : [
            ["/", t("navHome")],
            ["/doctors", t("navDoctors")],
          ];

  return (
    <div className="wrap page narrow" dir={isRtl(shown) ? "rtl" : "ltr"}>
      <h1>{message}</h1>
      <div className="tools">
        {children}
        {ways.map(([href, label]) => (
          <Link key={href} className="btn outline" href={href}>
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
