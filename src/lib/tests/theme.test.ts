import { describe, expect, it } from "vitest";
import {
  applyTheme,
  nextTheme,
  resolveTheme,
  storeTheme,
  storedTheme,
  THEME_STORAGE_KEY,
  type Theme,
} from "../theme";

/** Minimal localStorage stand-in; node tests have no DOM. */
function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

/** Minimal element stand-in: only the classList bit applyTheme touches. */
function fakeElement(...classes: string[]) {
  const set = new Set(classes);
  return {
    classList: {
      toggle: (name: string, force?: boolean) => {
        const on = force ?? !set.has(name);
        if (on) set.add(name);
        else set.delete(name);
        return on;
      },
      contains: (name: string) => set.has(name),
    },
    set,
  };
}

describe("resolveTheme", () => {
  it("follows the OS preference on first visit (no stored value)", () => {
    expect(resolveTheme(null, false)).toBe("light");
    expect(resolveTheme(null, true)).toBe("dark");
  });

  it("lets a stored choice win over the OS preference", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("light", true)).toBe("light");
  });

  it("falls back to the OS preference for junk stored values", () => {
    expect(resolveTheme("banana", true)).toBe("dark");
    expect(resolveTheme("", false)).toBe("light");
  });
});

describe("nextTheme", () => {
  it("round-trips light to dark and back", () => {
    const first: Theme = nextTheme("light");
    expect(first).toBe("dark");
    expect(nextTheme(first)).toBe("light");
  });
});

describe("storedTheme / storeTheme", () => {
  it("persists a theme under the shared key and reads it back", () => {
    const storage = fakeStorage();
    storeTheme(storage, "dark");
    expect(storage.data.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(storedTheme(storage)).toBe("dark");
  });

  it("returns null when nothing valid is stored", () => {
    expect(storedTheme(fakeStorage())).toBeNull();
    expect(storedTheme(fakeStorage({ [THEME_STORAGE_KEY]: "purple" }))).toBeNull();
  });
});

describe("applyTheme", () => {
  it("sets the dark class for dark and removes it for light", () => {
    const el = fakeElement();
    applyTheme(el, "dark");
    expect(el.classList.contains("dark")).toBe(true);
    applyTheme(el, "light");
    expect(el.classList.contains("dark")).toBe(false);
  });
});
