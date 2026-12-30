import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { translator } from "@/i18n/app";
import { localeOfPage } from "@/i18n/locale";
import ProblemScreen from "../ProblemScreen";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const LOCALES = ["en", "ur", "roman_ur", "ps"] as const;

const screen = (props: Parameters<typeof ProblemScreen>[0]) =>
  renderToStaticMarkup(createElement(ProblemScreen, props));

describe("the screen for a page that is not there", () => {
  it.each(LOCALES)(
    "speaks the patient's language and links home and to the doctors (%s)",
    (locale) => {
      const t = translator(locale);
      const html = screen({ message: t("pageNotFound"), locale, role: "patient" });
      expect(html).toContain(t("pageNotFound"));
      expect(html).toContain(`href="/"`);
      expect(html).toContain(`href="/doctors"`);
      expect(html).toContain(t("navHome"));
      expect(html).toContain(t("navDoctors"));
      expect(html).toContain(
        locale === "ur" || locale === "ps" ? 'dir="rtl"' : 'dir="ltr"',
      );
    },
  );

  it("is not English for a patient who reads Urdu", () => {
    const html = screen({
      message: translator("ur")("pageNotFound"),
      locale: "ur",
      role: null,
    });
    expect(html).not.toContain("This page could not be found.");
  });

  it("sends a doctor to the dashboard, in English, whatever the language cookie says", () => {
    const html = screen({
      message: translator("en")("pageNotFound"),
      locale: "ur",
      role: "doctor",
    });
    expect(html).toContain('href="/dashboard"');
    expect(html).toContain("Dashboard");
    expect(html).not.toContain('href="/doctors"');
    expect(html).toContain('dir="ltr"');
  });

  it("sends an admin to the overview", () => {
    const html = screen({ message: "x", locale: "en", role: "admin" });
    expect(html).toContain('href="/admin"');
    expect(html).not.toContain('href="/doctors"');
  });
});

describe("the language of a page that has gone wrong", () => {
  it.each([
    ["en", "en"],
    ["ur", "ur"],
    ["ur-Latn", "roman_ur"],
    ["ps", "ps"],
    ["fr", "en"],
    ["", "en"],
    [null, "en"],
  ])("reads %j as %s", (lang, locale) => {
    expect(localeOfPage(lang)).toBe(locale);
  });
});

describe("the screen for a page that failed", () => {
  it("says something went wrong, never what", async () => {
    const { default: PageError } = await import("@/app/error");
    const html = renderToStaticMarkup(
      createElement(PageError, {
        error: new Error("select * from patient where ZQSECRET"),
        reset: () => {},
      }),
    );
    expect(html).toContain(translator("en")("err_server_error"));
    expect(html).toContain(translator("en")("tryAgain"));
    expect(html).not.toContain("ZQSECRET");
    expect(html).toContain('href="/doctors"');
  });
});

describe("the not-found page", () => {
  async function notFoundFor(user: { role: string } | null, locale: string) {
    vi.resetModules();
    vi.doMock("@/lib/server/session", () => ({ currentUser: async () => user }));
    vi.doMock("@/lib/server/locale", () => ({ getLocale: async () => locale }));
    const { default: NotFound } = await import("@/app/not-found");
    return renderToStaticMarkup(await NotFound());
  }

  it("is in the patient's language", async () => {
    const html = await notFoundFor({ role: "patient" }, "ps");
    expect(html).toContain(translator("ps")("pageNotFound"));
    expect(html).toContain('dir="rtl"');
  });

  it("is in English with the doctor's dashboard for a doctor", async () => {
    const html = await notFoundFor({ role: "doctor" }, "ur");
    expect(html).toContain("This page could not be found.");
    expect(html).toContain('href="/dashboard"');
  });

  it("serves a visitor who is not signed in", async () => {
    const html = await notFoundFor(null, "roman_ur");
    expect(html).toContain(translator("roman_ur")("pageNotFound"));
    expect(html).toContain('href="/doctors"');
  });
});
