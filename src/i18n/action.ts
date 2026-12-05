import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, hasLocale, localizePath, type Locale } from "./config";

/**
 * Server Actions can't read root params, so they use the language cookie,
 * which the proxy keeps in step with the page the user is on.
 */
export async function getActionLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return hasLocale(value) ? value : DEFAULT_LOCALE;
}

/** "/cookbook" -> "/he/cookbook" using the language cookie. For redirects from Server Actions. */
export async function localHref(path: string): Promise<string> {
  return localizePath(path, await getActionLocale());
}
