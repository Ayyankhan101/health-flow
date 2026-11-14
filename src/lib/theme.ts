/**
 * Light/dark theme state. Pure functions over injected storage and targets so
 * the node test suite can exercise them without a DOM; browser wiring lives in
 * the theme toggle components and the inline first-paint script in layout.tsx,
 * which mirrors resolveTheme() (it cannot import modules).
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "healthflow-theme";

/** The slice of localStorage this module needs. */
export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The slice of an element applyTheme() touches. */
export interface ThemeTarget {
  classList: {
    toggle(name: string, force?: boolean): unknown;
  };
}

function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/** Stored choice wins; otherwise the OS preference decides (first visit). */
export function resolveTheme(stored: string | null, prefersDark: boolean): Theme {
  if (isTheme(stored)) return stored;
  return prefersDark ? "dark" : "light";
}

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

export function storedTheme(storage: ThemeStorage): Theme | null {
  const raw = storage.getItem(THEME_STORAGE_KEY);
  return isTheme(raw) ? raw : null;
}

export function storeTheme(storage: ThemeStorage, theme: Theme): void {
  storage.setItem(THEME_STORAGE_KEY, theme);
}

/** Applies the theme to <html> by maintaining its `dark` class. */
export function applyTheme(target: ThemeTarget, theme: Theme): void {
  target.classList.toggle("dark", theme === "dark");
}
