import type { Metadata, Viewport } from "next";
import {
  Noto_Naskh_Arabic,
  Noto_Nastaliq_Urdu,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import ThemeToggle from "@/components/ThemeToggle";

// Self-hosted by next/font: no render-blocking request to Google on any page.
// The Urdu and Pashto faces are large, so they are not preloaded; the browser
// fetches them only when a lang="ur" / lang="ps" page actually uses them.
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
  variable: "--font-jakarta",
});
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-naskh",
  preload: false,
});
const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  display: "swap",
  variable: "--font-nastaliq",
  preload: false,
});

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
    <html
      lang="en"
      className={`${jakarta.variable} ${naskh.variable} ${nastaliq.variable}`}
    >
      <head>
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
