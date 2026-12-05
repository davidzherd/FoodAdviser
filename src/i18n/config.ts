export const LOCALES = ["en", "he", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "en";

export const LOCALE_COOKIE = "NEXT_LOCALE";
export const THEME_COOKIE = "theme";

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** Each language's own name, shown the same in every UI language. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: "English",
  he: "עברית",
  ru: "Русский",
};

export function hasLocale(value: string | undefined | null): value is Locale {
  return !!value && (LOCALES as readonly string[]).includes(value);
}

export function isTheme(value: string | undefined | null): value is Theme {
  return !!value && (THEMES as readonly string[]).includes(value);
}

export function dir(locale: Locale): "ltr" | "rtl" {
  return locale === "he" ? "rtl" : "ltr";
}

/** "/fridge" -> "/he/fridge". Leaves external and already-prefixed paths alone. */
export function localizePath(path: string, locale: Locale): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  const first = path.split(/[/?#]/)[1];
  if (hasLocale(first)) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** "/he/fridge?x=1" -> "/fridge?x=1" */
export function stripLocale(path: string): string {
  const first = path.split(/[/?#]/)[1];
  if (!hasLocale(first)) return path;
  const rest = path.slice(first.length + 1);
  return rest === "" || rest.startsWith("?") || rest.startsWith("#") ? `/${rest}` : rest;
}

/** Only allow same-site relative paths as redirect targets. */
export function safeNext(next: unknown, fallback = "/fridge"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
