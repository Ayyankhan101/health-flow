import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Header, { type Notice } from "@/components/Header";
import Link from "@/components/Link";
import { RoundLogo } from "@/components/Logo";
import { dataMode } from "@/db/config";
import { noticeKey, translator } from "@/i18n/app";
import { canonicalOrigin, trustedOrigins } from "@/lib/origin";
import { demoPhoto } from "@/lib/server/demo-photos";
import { getLocale } from "@/lib/server/locale";
import { listNotifications, noticeHref } from "@/lib/server/notifications";
import { currentUser } from "@/lib/server/session";
import { resolveTheme, THEME_COOKIE } from "@/lib/theme";
import { formatInClinicTime } from "@/lib/time";
import { isRtl } from "@/packages/clinical-protocol";
import "./globals.css";
import "./dark.css";

export const metadata: Metadata = {
  // Apps that show a shared link fetch its picture from outside, so they need the whole address.
  metadataBase: new URL(
    canonicalOrigin(trustedOrigins(process.env), "http://localhost:3055"),
  ),
  openGraph: { siteName: "Shifa Flow", type: "website" },
  title: "Shifa Flow | Find a doctor",
  description:
    "Describe your symptoms, book a video consultation with a verified doctor and keep your health record. Shifa Flow does not diagnose or prescribe.",
  robots: { index: false, follow: false },
};

async function getTheme() {
  return resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
}

export async function generateViewport(): Promise<Viewport> {
  const dark = (await getTheme()) === "dark";
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: dark ? "#0e1a1d" : "#008375",
    colorScheme: dark ? "dark" : "only light",
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, locale, theme] = await Promise.all([
    currentUser(),
    getLocale(),
    getTheme(),
  ]);
  const t = translator(locale);
  const demo = dataMode() === "demo";
  const notices: Notice[] = user
    ? (await listNotifications(user.id)).map((row) => ({
        id: row.id,
        text: `${t(noticeKey(row.kind))} · ${formatInClinicTime(new Date(row.createdAt).toISOString(), locale)}`,
        unread: row.readAt === null,
        href: noticeHref(user.role, row),
      }))
    : [];

  return (
    <html
      lang={locale === "roman_ur" ? "ur-Latn" : locale}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      data-theme={theme}
    >
      <body data-role={user?.role}>
        {demo && (
          <div className="demo-banner" role="note">
            {t("demoBanner")}
          </div>
        )}
        <Header
          locale={locale}
          theme={theme}
          user={
            user
              ? { name: user.fullName, role: user.role, photo: demoPhoto(user.email) }
              : null
          }
          notices={notices}
        />
        <RoundLogo className="print-logo" alt="" loading="lazy" />
        <main>{children}</main>
        <footer className="noprint">
          <div className="wrap spread">
            <div className="row">
              <RoundLogo alt="" loading="lazy" />
              <span>{t("notEmergencyService")}</span>
            </div>
            {!user && <Link href="/join">{t("joinDoctor")}</Link>}
          </div>
        </footer>
      </body>
    </html>
  );
}
