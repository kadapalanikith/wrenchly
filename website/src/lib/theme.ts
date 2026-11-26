// Website appearance: light | dark | system, persisted in localStorage.
// "system" removes the data-theme attribute so the CSS media query decides (and keeps tracking the OS).

export type ThemePreference = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "wrenchly-theme";

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

/** Inline, dependency-free, runs in <head> before paint. Must never throw. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);}}catch(e){}})();`;

export function applyThemePreference(pref: ThemePreference, root: { setAttribute(n: string, v: string): void; removeAttribute(n: string): void }) {
  if (pref === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", pref);
}
