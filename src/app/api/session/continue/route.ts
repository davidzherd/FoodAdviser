import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  THEME_COOKIE,
  hasLocale,
  isTheme,
  localizePath,
  safeNext,
  stripLocale,
} from "@/i18n/config";

const YEAR = 60 * 60 * 24 * 365;

/**
 * Every sign-in lands here: apply the user's saved theme and language on this
 * device, then continue to where they were going, in their language.
 */
export async function GET(request: NextRequest) {
  const session = await auth();
  const next = stripLocale(safeNext(request.nextUrl.searchParams.get("next")));
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  let locale = hasLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  let theme: string | null = null;

  if (session?.user?.id) {
    const [prefs] = await db
      .select({ theme: users.theme, locale: users.locale })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    if (hasLocale(prefs?.locale)) locale = prefs.locale;
    if (isTheme(prefs?.theme)) theme = prefs.theme;
  }

  const response = NextResponse.redirect(new URL(localizePath(next, locale), request.url));
  response.cookies.set(LOCALE_COOKIE, locale, { path: "/", maxAge: YEAR, sameSite: "lax" });
  if (theme) response.cookies.set(THEME_COOKIE, theme, { path: "/", maxAge: YEAR, sameSite: "lax" });
  return response;
}
