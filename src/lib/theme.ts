export type ThemePreference = "system" | "light" | "dark";
export const THEME_COOKIE_NAME = "charminar-theme";
export const THEME_STORAGE_KEY = "charminar-theme";

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === "light" || raw === "dark" || raw === "system") return raw;
  // Default to dark Obsidian mode to match the approved Charminar Arena design mockup on first visit
  return "dark";
}
