import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Header, { type Notice } from "@/components/Header";
import { dataMode } from "@/db/config";
import { noticeKey, translator } from "@/i18n/app";
import { getLocale } from "@/lib/server/locale";
import { listNotifications } from "@/lib/server/notifications";
import { currentUser } from "@/lib/server/session";
import { formatInClinicTime } from "@/lib/time";
import { isRtl } from "@/packages/clinical-protocol";
import "./globals.css";

export const metadata: Metadata = {
  title: "HealthFlow | Find a doctor",
  description:
    "Describe your symptoms, book a video consultation with a verified doctor and keep your health record. HealthFlow does not diagnose or prescribe.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#008678",
  colorScheme: "only light",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, locale] = await Promise.all([currentUser(), getLocale()]);
  const t = translator(locale);
  const demo = dataMode() === "demo";
  const notices: Notice[] = user
    ? (await listNotifications(user.id)).map((row) => ({
        id: row.id,
        text: `${t(noticeKey(row.kind))} · ${formatInClinicTime(new Date(row.createdAt).toISOString(), locale)}`,
        unread: row.readAt === null,
      }))
    : [];

  return (
    <html
      lang={locale === "roman_ur" ? "ur-Latn" : locale}
      dir={isRtl(locale) ? "rtl" : "ltr"}
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        {demo && (
          <div className="demo-banner" role="note">
            {t("demoBanner")}
          </div>
        )}
        <Header
          locale={locale}
          user={user ? { name: user.fullName, role: user.role } : null}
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
