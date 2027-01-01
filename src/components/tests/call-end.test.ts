import { describe, expect, it } from "vitest";
import { errorText, translator } from "@/i18n/app";
import { FINAL, mediaProblem } from "../call-end";

const LOCALES = ["en", "ur", "roman_ur", "ps"] as const;

describe("what ends a call for good", () => {
  it.each([
    "visit_completed",
    "visit_cancelled",
    "call_over",
    "not_signed_in",
    "doctor_not_approved",
  ])("stops the polling on %s", (code) => {
    expect(FINAL.has(code)).toBe(true);
  });

  it("keeps polling while the call has not opened or the report awaits review", () => {
    expect(FINAL.has("too_early")).toBe(false);
    expect(FINAL.has("report_not_reviewed")).toBe(false);
  });

  it("says a completed visit has ended and a cancelled one was cancelled, in plain words", () => {
    expect(errorText("en", "visit_completed")).toBe("This visit has ended.");
    expect(errorText("en", "visit_cancelled")).toBe("This visit was cancelled.");
    for (const locale of LOCALES) {
      const server = errorText(locale, "server_error");
      expect(errorText(locale, "visit_completed")).not.toBe(server);
      expect(errorText(locale, "visit_cancelled")).not.toBe(server);
    }
  });
});

describe("a camera or microphone that cannot be used", () => {
  it.each(LOCALES)("says none was found, and suggests audio only (%s)", (locale) => {
    const text = mediaProblem({ name: "NotFoundError" }, locale);
    expect(text).toBe(translator(locale)("noDevice"));
    expect(text).toContain(translator(locale)("audioOnly"));
  });

  it.each(LOCALES)("keeps its own text for a refused permission (%s)", (locale) => {
    expect(mediaProblem({ name: "NotAllowedError" }, locale)).toBe(
      translator(locale)("noMedia"),
    );
    expect(mediaProblem(new Error("x"), locale)).toBe(translator(locale)("noMedia"));
  });

  // The browser inside another app often has no camera access at all.
  it.each(LOCALES)("names a browser that can make calls (%s)", (locale) => {
    const text = mediaProblem(new TypeError("undefined is not an object"), locale);
    expect(text).toContain("Chrome");
    expect(text).toContain("Safari");
  });

  it.each(LOCALES)("names the button to press when a call fails (%s)", (locale) => {
    const t = translator(locale);
    expect(t("callFailed")).toContain(t("tryAgain"));
  });
});
