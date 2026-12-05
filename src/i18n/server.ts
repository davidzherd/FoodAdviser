import { lang } from "next/root-params";
import { DEFAULT_LOCALE, hasLocale, type Locale } from "./config";
import { dictionaryFor, type Dictionary } from "./dictionaries";

/** The language of the current page (the /en, /he or /ru prefix). Server Components only. */
export async function getLocale(): Promise<Locale> {
  const value = await lang();
  return hasLocale(value) ? value : DEFAULT_LOCALE;
}

/** The UI strings for the current page. Server Components only. */
export async function getDictionary(): Promise<{ locale: Locale; t: Dictionary }> {
  const locale = await getLocale();
  return { locale, t: dictionaryFor(locale) };
}
