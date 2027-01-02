/** The product is called Shifa Flow. The old name must not come back on a screen. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Logo, { RoundLogo } from "@/components/Logo";
import { LOCALES } from "@/packages/clinical-protocol";
import { APP_COPY } from "../app";

const NAME = "Shifa Flow";
/** Also finds a name that is split by a tag. Lower case is left out: `healthflow` is in technical names. */
const OLD_NAME = /Health(\s|<\/?\w+>|-)*[Ff]low/;
const NAMES_THE_PRODUCT = [
  "notEmergencyService",
  "consentLabel",
  "testModeNote",
] as const;

const sources = (readdirSync("src", { recursive: true }) as string[]).filter(
  (path) => /\.(tsx?|css)$/.test(path) && !path.includes("tests/"),
);

describe("the name of the product", () => {
  it("is in the logo", () => {
    const text = renderToStaticMarkup(createElement(Logo)).replace(/<[^>]+>/g, "");
    expect(text).toBe(NAME);
  });

  it("is what a screen reader says for the round logo", () => {
    expect(renderToStaticMarkup(createElement(RoundLogo))).toContain(`alt="${NAME}"`);
  });

  it("is in the title and the description of the site", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toContain(`title: "${NAME} | Find a doctor"`);
    expect(layout).toContain(`${NAME} does not diagnose or prescribe.`);
  });

  it.each(LOCALES)("is in every sentence that names the product: %s", (locale) => {
    for (const key of NAMES_THE_PRODUCT) {
      expect(APP_COPY[key][locale], key).toContain(NAME);
    }
  });

  it("has replaced the old name in everything under src", () => {
    expect(sources.length).toBeGreaterThan(100);
    expect(
      sources.filter((path) => OLD_NAME.test(readFileSync(join("src", path), "utf8"))),
    ).toEqual([]);
  });
});
