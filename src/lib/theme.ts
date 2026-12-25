export type Theme = "light" | "dark";

export const THEME_COOKIE = "hf_theme";

/** Light is the product's own look, so anything but an explicit choice of dark is light. */
export function resolveTheme(raw: unknown): Theme {
  return raw === "dark" ? "dark" : "light";
}
