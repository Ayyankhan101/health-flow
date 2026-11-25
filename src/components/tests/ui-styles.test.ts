import { describe, expect, it } from "vitest";
import {
  alertClasses,
  badgeClasses,
  BADGE_TONES,
  wordmarkTextClasses,
  wordmarkTileClasses,
} from "@/components/ui-styles";

describe("wordmark classes", () => {
  it("scales the tile and its radius together across sizes", () => {
    expect(wordmarkTileClasses("dark", "sm")).toContain("size-8");
    expect(wordmarkTileClasses("dark", "sm")).toContain("rounded-xl");
    expect(wordmarkTileClasses("dark", "md")).toContain("size-9");
    expect(wordmarkTileClasses("dark", "lg")).toContain("size-10");
  });

  it("uses the teal tile on light surfaces and signal green only on the landing", () => {
    expect(wordmarkTileClasses("dark", "md")).toContain("bg-teal-800");
    expect(wordmarkTileClasses("light", "md")).toContain("bg-white/15");
    expect(wordmarkTileClasses("landing", "md")).toContain("bg-[#0cff81]");
  });

  it("keeps the label readable in dark mode except on tinted bands", () => {
    expect(wordmarkTextClasses("dark", "md")).toContain("dark:text-stone-100");
    expect(wordmarkTextClasses("light", "md")).toContain("text-white");
    expect(wordmarkTextClasses("landing", "md")).toContain("text-white");
  });
});

describe("alertClasses", () => {
  it("is the one boxed error style with light and dark colours", () => {
    const classes = alertClasses();
    expect(classes).toContain("rounded-panel");
    expect(classes).toContain("bg-red-50");
    expect(classes).toContain("dark:bg-red-950");
    expect(classes).toContain("text-red-700");
    expect(classes).toContain("dark:text-red-400");
  });

  it("appends caller spacing and width without losing the base style", () => {
    const classes = alertClasses("mt-3 w-full");
    expect(classes).toContain("mt-3");
    expect(classes).toContain("w-full");
    expect(classes).toContain("bg-red-50");
  });
});

describe("badgeClasses", () => {
  it("defaults to the neutral md chip", () => {
    const classes = badgeClasses();
    expect(classes).toContain("px-2.5");
    expect(classes).toContain("py-1");
    expect(classes).toContain("text-xs");
    expect(classes).toContain(BADGE_TONES.neutral);
  });

  it("has a compact sm size that never drops below 12px text", () => {
    const classes = badgeClasses("teal", "sm");
    expect(classes).toContain("px-2");
    expect(classes).toContain("py-0.5");
    expect(classes).not.toMatch(/text-\[\d+px\]/);
  });

  it("falls back to neutral for an unknown tone", () => {
    expect(badgeClasses("not-a-tone")).toContain(BADGE_TONES.neutral);
  });

  it("has a green tone for paid/success state", () => {
    expect(badgeClasses("green")).toContain("emerald");
  });

  it("keeps a dark variant for every tone", () => {
    for (const tone of Object.values(BADGE_TONES)) {
      expect(tone).toContain("dark:");
    }
  });
});
