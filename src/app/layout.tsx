import type { Metadata, Viewport } from "next";
import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: "Healthflow — Guiding patients, supporting doctors",
  description:
    "Healthflow collects a patient's reported medical history before an appointment and gives the doctor a structured, source-linked report. It does not diagnose or prescribe.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Draw under the notch / home indicator; globals.css pads for the insets.
  viewportFit: "cover",
  themeColor: "#115e59",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600&family=Noto+Nastaliq+Urdu:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        {/* Set the theme class before first paint to avoid a light flash.
           Mirrors resolveTheme() in src/lib/theme.ts — this runs inline in the
           head, so it cannot import modules (kept in sync by design). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              '(function(){try{var t=null;try{t=localStorage.getItem("healthflow-theme")}catch(e){}if(t!=="light"&&t!=="dark"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}if(t==="dark"){document.documentElement.classList.add("dark")}}catch(e){}})();',
          }}
        />
      </head>
      <body className="min-h-dvh antialiased">
        {children}
        <ThemeToggle floating />
      </body>
    </html>
  );
}
