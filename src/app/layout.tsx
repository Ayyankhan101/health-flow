import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import Header, { type Notice } from "@/components/Header";
import { dataMode } from "@/db/config";
import { noticeKey, translator } from "@/i18n/app";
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
  title: "HealthFlow | Find a doctor",
  description:
    "Describe your symptoms, book a video consultation with a verified doctor and keep your health record. HealthFlow does not diagnose or prescribe.",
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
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
        <main>{children}</main>
        <footer className="noprint">
          <div className="wrap spread">
            <span>{t("notEmergencyService")}</span>
            {!user && <Link href="/join">{t("joinDoctor")}</Link>}
          </div>
        </footer>
      </body>
    </html>
  );
}
