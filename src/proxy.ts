import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, hasLocale, type Locale } from "@/i18n/config";

const PROTECTED = ["fridge", "ideas", "meals", "cookbook", "recipes", "settings"];
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];

function preferredLocale(request: NextRequest): Locale {
  const saved = request.cookies.get(LOCALE_COOKIE)?.value;
  if (hasLocale(saved)) return saved;
  // Accept-Language: "he-IL,he;q=0.9,en;q=0.8" -> first supported base language
  const header = request.headers.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const base = part.split(";")[0].trim().toLowerCase().split("-")[0];
    if (base === "iw") return "he";
    if (hasLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/** Session cookies, including the chunked form Auth.js uses for large tokens (".0", ".1"…). */
function sessionCookieNames(request: NextRequest) {
  return request.cookies
    .getAll()
    .map((c) => c.name)
    .filter((name) => SESSION_COOKIES.some((base) => name === base || name.startsWith(`${base}.`)));
}

/** Decrypts the session cookie. "none" = no cookie; "invalid" = expired, tampered or from an old secret. */
async function sessionState(request: NextRequest): Promise<"valid" | "invalid" | "none"> {
  const names = sessionCookieNames(request);
  if (names.length === 0) return "none";
  const secureCookie = names.some((name) => name.startsWith("__Secure-"));
  try {
    const token = await getToken({ req: request, secret: process.env.AUTH_SECRET, secureCookie });
    return token?.sub ? "valid" : "invalid";
  } catch {
    return "invalid";
  }
}

function clearSession(response: NextResponse, request: NextRequest) {
  for (const name of sessionCookieNames(request)) response.cookies.delete(name);
  return response;
}

/**
 * 1. Every page lives under a language prefix (/en, /he, /ru); add one if missing.
 *    Unknown file-like paths (/foo.txt) get a real 404 instead of a page.
 * 2. Auth check: visitors without a valid session go to sign-in, keeping where they were
 *    heading. A cookie that no longer decrypts is cleared. Pages and actions still verify
 *    the session against the database (see lib/dal.ts).
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [, first, second] = pathname.split("/");

  if (!hasLocale(first)) {
    const locale = preferredLocale(request);
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    // "/robots.txt" style requests for files that don't exist: render the 404 page in place.
    if (/\.[^/]+$/.test(pathname)) return NextResponse.rewrite(url);
    return NextResponse.redirect(url);
  }

  const session = await sessionState(request);
  if (session !== "valid" && PROTECTED.includes(second)) {
    const url = new URL(`/${first}/signin`, request.url);
    url.searchParams.set("next", pathname + search);
    if (session === "invalid") url.searchParams.set("reason", "expired");
    return clearSession(NextResponse.redirect(url), request);
  }

  const response = NextResponse.next();
  if (session === "invalid") clearSession(response, request);
  if (request.cookies.get(LOCALE_COOKIE)?.value !== first) {
    response.cookies.set(LOCALE_COOKIE, first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

export const config = {
  // Everything except API routes, Next internals and the files the app really serves.
  matcher: ["/((?!api|_next|__nextjs|favicon\\.ico|robots\\.txt|sitemap\\.xml).*)"],
};
