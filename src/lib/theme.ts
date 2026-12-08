export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

/** Browser chrome colour per resolved theme; matches --color-bg in globals.css. */
export const THEME_COLORS = { light: "#ffffff", dark: "#000000" } as const;

/**
 * Runs in <head> before the first paint so the page never flashes the wrong theme.
 * Kept dependency-free and wrapped in try, because storage can throw in private mode.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}");var t=p==="light"||p==="dark"?p:(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`;
