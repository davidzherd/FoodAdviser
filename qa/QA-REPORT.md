# FoodAdviser QA Report

Date: 2026-12-04. Tester: QA agent. Build: `next dev` (Next 16.5.0, Turbopack), http://localhost:3000.

## Summary

Most of the app sits behind sign-in, and the brief said not to sign in. Signed-out testing therefore reached only: landing (`/{en,he,ru}`), `/signin`, `/register`, the 404 pages, `/api/auth/*`, `/api/session/continue`, and the proxy redirect and locale logic. `/meals`, `/fridge`, `/ideas`, `/cookbook`, `/recipes/*` and `/settings` were only verified as refusing signed-out access. Findings for those pages come from code reading and are marked "static".

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 0 |
| Medium | 4 |
| Low | 11 |
| Observations / UX / a11y | 16 |

Covered:
- Every reachable page at 375x812, 768x1024 and desktop (800x600 and 1024x768 pane), in light and dark.
- All three locales, including RTL Hebrew.
- Form validation, bad input, redirect and open-redirect probes, locale negotiation, malformed URLs, wrong HTTP methods, a forged or stale session cookie, keyboard focus, contrast, console errors and server logs.
- `tsc --noEmit` and `eslint src` both pass with no output.
- No hydration warnings or console errors on normal signed-out pages.
- Dictionaries are fully typed (`Dictionary` type), so no missing keys.
- No horizontal overflow at 375px on landing, signin or register in en, he or ru.

Screenshots are in `A:\Projects\FoodAdviser\qa\screenshots\`.

## Bugs

### BUG-001 (Medium): Invalid or expired session cookie shows the authenticated app shell with HTTP 200, then redirects without `next` or locale
- Area: all protected routes, e.g. `/en/meals`. Viewport: mobile 375x812 (same on desktop).
- Steps:
  1. Set cookie `authjs.session-token=garbage` (`document.cookie`).
  2. Open `/en/meals?q=pasta`.
- Expected: redirect straight to `/en/signin?next=%2Fen%2Fmeals%3Fq%3Dpasta`, as happens with no cookie.
- Actual:
  - `src/proxy.ts` only checks that a cookie exists, so it passes the request.
  - The page returns 200 and streams the authenticated shell (header, "?" avatar, Fridge/Meals/Cookbook/Settings tab bar, empty body).
  - `requireUser()` then calls `redirect("/signin")` inside Suspense, which is delivered as `<meta http-equiv="refresh" content="1;url=/signin">` plus a `NEXT_REDIRECT` payload. The destination and its query (`?q=pasta`) are lost, and the user lands on `/en/signin` with no `next`.
  - Same for `/en/fridge`, `/en/recipes/new`, `/en/settings` and `/en/recipes/<uuid>` (all return 200 with `curl`).
  - Same for real users whose JWT has expired or whose account was deleted, and for share links (`?share=`) opened with a stale cookie.
- Evidence: `qa/screenshots/stale-cookie-app-shell-flash-mobile.jpg`. The server log shows `[auth][error] JWTSessionError / JWEInvalid` on every request, because the bad cookie is never cleared.
- Suspected source: `src/lib/dal.ts:57-61` (`redirect("/signin")` with no `next` or locale) and `src/proxy.ts:35-40` (cookie-presence-only check).

### BUG-002 (Medium): Any URL ending in a file extension returns HTTP 200 with the HTML 404 page (soft 404)
- Area: `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest`, `/icon.png`, `/apple-icon.png`, `/foo.txt`. Viewport: n/a.
- Steps: `curl -i http://localhost:3000/robots.txt`.
- Expected: 404 (or a real robots/sitemap).
- Actual: `200 text/html`, the localized "404 / This page isn't in the fridge" page, `Cache-Control: no-store`. The matcher in `src/proxy.ts` excludes paths with a dot, so `[lang]` captures `robots.txt` and renders not-found with status 200. Crawlers will treat the site as having a robots.txt and sitemap that are really HTML.
- Suspected source: `src/proxy.ts:50-53` (matcher) together with `src/app/[lang]/layout.tsx`. `generateStaticParams` is not strict, so the `[lang]` segment is not validated. Fix by validating `lang` with `hasLocale` / `dynamicParams=false`.

### BUG-003 (Medium, static, security): Email enumeration and no brute-force protection on credential sign-in and register
- Area: `/signin`, `/register`.
- Actual:
  - `signInWithPassword` returns the distinct error `googleAccount` ("This email is set up with Google…") for existing Google-only emails, and `invalid` otherwise.
  - `register` returns `emailTaken` / `googleAccount`.
  - For a non-existent user `authorize()` returns before running scrypt (~175 ms round trip observed). For an existing user it runs scrypt, so timing also leaks existence.
  - No rate limiting or lockout anywhere. The sign-in action does the DB lookup, then `signIn()` repeats it.
- Suspected source: `src/app/actions.ts:79-100` and `src/auth.ts:25-33`.

### BUG-004 (Medium, dev-mode noise but real): Every unknown-route 404 logs `Could not validate instant ... NEXT_HTTP_ERROR_FALLBACK;404`
- Area: any 404 under `/[lang]/…` (e.g. `/en/nope`, `/en/%00`, `/foo.txt`).
- Actual:
  - The server log and browser console show `Error: Route "/[lang]/[...rest]": Could not validate \`instant\` because an error prevented the target segment from rendering.` The cause is `notFound()` at `src/app/[lang]/[...rest]/page.tsx:5`.
  - The Next dev overlay shows a red "Issue" badge on every 404 page (see `qa/screenshots/404-mobile-dev-issue-badge.jpg`). It will also confuse devs and may indicate a `cacheComponents` / `unstable_instant` validation problem with the catch-all route.
- Suspected source: `src/app/[lang]/[...rest]/page.tsx:4-6` with `next.config.ts` `cacheComponents: true`.

### BUG-005 (Low): Accept-Language q-values are ignored, so a language the user rejected can win
- Area: `src/proxy.ts` locale negotiation on `/`.
- Steps and actual:
  - `Accept-Language: en;q=0.1,he;q=1` redirects to `/en` (expected `/he`).
  - `ru;q=0` redirects to `/ru` (expected: not Russian).
  - `*` falls back to `en`, which is fine.
- Suspected source: `src/proxy.ts:7-17` (takes the first supported tag in header order).

### BUG-006 (Low): Misleading validation messages
- Area: `/register`.
- Steps and actual (limits bypassed via `noValidate`, which the HTML `maxLength` normally prevents):
  - Name of 81 characters shows "Enter your name." (blank-name message).
  - Password over 200 characters shows "Use at least 8 characters…". The code maps `.max(200, "passwordShort")` and `.max(80, "nameRequired")`.
  - Sign-in with an invalid email format says "Enter a valid email address", but a >254-character email would too.
- Suspected source: `src/app/actions.ts:104-108`.

### BUG-007 (Low): Unknown locale prefix is treated as a path, not a locale
- Steps: `GET /fr`, `/EN`, `/English/signin`.
- Actual: 307 to `/ru/fr` (or `/{cookie-locale}/fr`), `/en/EN`, etc., then a 404. The URL `/EN` should redirect to `/en`, and `/fr` is a plausible user-typed URL.
- Suspected source: `src/proxy.ts:25-31`.

### BUG-008 (Low): Malformed percent-encoding in the path returns an unthemed, unlocalized default Next 400 page
- Steps: `GET /en/%E0%A4%A`. Response is `400 Bad Request` with Next's default "Bad Request" HTML (data-next-head markup, English, unstyled), with no branding or locale.
- Suspected source: framework default; add a global error/400 handling path (the proxy does not catch this).

### BUG-009 (Low): The "Back to my fridge" 404 button is wrong for signed-out visitors
- Area: `/en/nope`, 404 page. The sole CTA goes to `/fridge`, which bounces a signed-out user to the sign-in page. Copy ("This page isn't in the fridge") and CTA assume a signed-in user. There is also no header, wordmark or home link on 404, and the `<title>` is just "FoodAdviser" (not "Not found").
- Suspected source: `src/app/[lang]/not-found.tsx:5-17`.

### BUG-010 (Low): Sign-in or register shows two alerts if `?error=` is in the URL and the form also errors; failed sign-in shifts layout
- Area: `/en/signin?error=AccessDenied`, then submit wrong credentials. The URL-error alert stays above the Google button while a second `role=alert` appears under the password. Both persist.
- Also on a failed submit the card grows and re-centres (`flex items-center` on `<main>`), so the form jumps ~15 px up. A scrollbar appeared at 800x600 (see `qa/screenshots/signin-failed-layout-shift-desktop.jpg`).
- Suspected source: `src/app/[lang]/signin/page.tsx:50-56`, `src/components/auth-card.tsx:17`.

### BUG-011 (Low): Stale or garbage session cookie is never cleared
- Actual: it logs `JWTSessionError` on every request, including the public landing page, where `getCurrentUser()` runs in `HeaderLink` and `PrimaryCta`. Server console fills with stack traces (~8 per page view).
- Suspected source: `src/lib/dal.ts:27` calls `auth()` and ignores the decode error.

### BUG-012 (Low, static): `ImageFallback` uses `title.trim().charAt(0)`, which splits surrogate pairs
- Actual: a recipe or meal titled "🍕 Pizza", or with any astral character first, renders a lone surrogate (replacement-glyph box) in the placeholder tile. Not reachable signed out.
- Suspected source: `src/components/smart-image.tsx:29`. Use `Array.from(title.trim())[0]`.

### BUG-013 (Low): Password-sign-in redirect and `api/auth/error` redirect drop the locale
- Steps: `/api/auth/error?error=x` gives 302 to `/signin?error=x` (no locale, then the proxy adds one from cookie or header). Credentials CSRF failures give `/signin?error=MissingCSRF`. Acceptable but means a user with a `he` cookie viewing `/ru` content jumps language.
- Suspected source: `src/auth.ts:44` (`pages: { signIn: "/signin", error: "/signin" }`).

### BUG-014 (Low): Weak form-field boundary contrast, thin focus indicator on inputs
- Input border is 1.38:1 against the card in both light (`#CBD8D3` on white) and dark themes, below WCAG 1.4.11 (3:1).
- Inputs use `focus:outline-none` and only change the border colour (`src/components/styles.ts` `fieldClass`), while buttons and links get the default 2px outline.
- Evidence: contrast computed in browser (light 1.40, dark 1.38).
- Suspected source: `src/components/styles.ts`, `src/app/globals.css` tokens `--shelf`.

### BUG-015 (Low): Touch targets under 44 px
- Password show/hide button is 36x36 (`size-9`). The footer "Create an account" and "Sign in" links, and the wordmark link, are ~14-20 px tall text links.
- Suspected source: `src/components/auth-forms.tsx:79`, `src/components/auth-card.tsx`.

## Unexpected results / observations (not clear bugs)

1. Language and theme can only be switched from Settings (signed in). Signed-out visitors on landing, signin and register have no language or theme switcher. They can only get another language via URL or Accept-Language, and a Hebrew speaker with an English browser cannot switch.
2. Landing "Get started" and header "Sign in" both go to `/signin`. A new visitor who wants to create an account has to find the "Create an account" link at the bottom of the card.
3. The sign-in card has no "forgot password" and no email verification flow. Registration is immediate with no confirmation email.
4. `Cache-Control: no-store` is sent on the prerendered landing, signin and register HTML (and `x-nextjs-cache: HIT`), which defeats CDN caching (dev server; verify in prod).
5. No security headers (CSP, X-Frame-Options, Referrer-Policy, HSTS) in dev responses, and `X-Powered-By: Next.js` is present.
6. `POST /api/session/continue` gives 405 as expected. `GET /api/session/continue` signed out redirects to `/en/fridge`, then to sign-in, using the `en` default even when `Accept-Language: ru` (it reads the cookie only).
7. `GET /api/auth/signout` serves Auth.js's un-themed default confirmation page (English, unbranded).
8. Server action latency: first failed login in a cold server took ~2.0 s (compile), later ones ~175 ms. First load of `/en/signin` cold was 0.84 s and the first 404 route ~0.5 s (dev compile).
9. In RTL (Hebrew) the wordmark dots mirror correctly, and the email and password inputs force `dir="ltr"` with `text-start`, so email text is left-aligned while the labels are right-aligned. This is intentional but visually inconsistent.
10. Hebrew sign-up footer: "חדשים ב-FoodAdviser?" mixes Hebrew and Latin on one line and the lead text leaves a one-word orphan ("לך.") at 375 px.
11. The Hebrew HTML has no obvious missing strings. All three dictionaries share one `Dictionary` type.
12. Wrong-password flow clears the password field (good) but the register form's password hint ("At least 8 characters") and the error message say the same thing, which is redundant.
13. `/api/session/continue?next=/%09/evil.com` redirects to `/en//evil.com` (same origin, harmless, normalized by a 308), but `safeNext` does not reject control characters.
14. The `next` parameter on signin is preserved as `/en/meals` (locale-prefixed) in the proxy but stripped and re-added by `stripLocale`. A signed-in user opening `/signin?next=/signin` is redirected once to `/fridge` (no loop).
15. Accessibility positives: landmarks, `role="alert"` for errors, `aria-pressed` on the password toggle, `role="img"` with `aria-label` on ingredient dots. There is no "skip to content" link, but pages are short.
16. Static review notes for signed-in pages (untested):
    - The Browse search resets scroll with `scroll={false}`. The `n` param is clamped to 960.
    - `MealFilters` fires `router.replace` 300 ms after typing. A query of `%` or `_` is escaped correctly.
    - `recipe-form` and `updateRecipe` return `generic` for any non-title/ingredients/steps validation failure (description > 500, servings 0, category > 40), so users get no field-specific message.
    - `setPantry` deletes then re-inserts all rows on every change, so rapid clicks could race (batched, but last-write-wins).
    - `createFridgeItem` and other actions throw raw `Error` for ownership failures, which would surface as the generic Next error page.

## Not tested (needs sign-in or external access)

- Fridge picker, ingredient drawer, "new item" photo upload (Cloudinary), What you can make (`/ideas`), Meals browse, search, filters, "Show more" pagination, save/unsave, cookbook, recipe detail, share links, create, edit and delete recipe, recipe photo upload, visibility toggle, and Settings (name, avatar, theme, language switcher). All require a session. The task said not to sign in, and creating a test account would write to the shared Neon database.
- Logged-in RTL layout of the nav, drawers and recipe pages.
- Google OAuth completion. Clicking "Continue with Google" correctly redirected to `accounts.google.com` with `redirect_uri=http://localhost:3000/api/auth/callback/google`, and I stopped there.
- Production build (`next build`/`start`): only the dev server was used.
- Load, concurrency and real brute-force testing.
