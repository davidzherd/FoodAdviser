# FoodAdviser UX proposals for the QA findings

Companion to `qa/ux-solutions.html` (visual mockups). Scope: signed-out area. Paths are under `A:\Projects\FoodAdviser`. Tokens, fonts and components are the existing ones; the only new token is `--color-field-edge`.

Priority: P1 ship next, P2 soon, P3 polish. Effort: S under a day, M a few days, L needs new infrastructure.

## Summary

| # | Issue | Recommended | Effort | Priority |
|---|---|---|---|---|
| BUG-001 | Stale cookie flashes app shell | C: redirect with `?next` and a "session ended" notice, clear cookie | M | P1 |
| BUG-002 | Dotted paths return 200 HTML 404 | Validate `lang`, real 404, add robots/sitemap | S | P1 |
| BUG-003 | Email enumeration, no rate limit | B: one generic error plus Google hint; rate limit; verify-email later | M | P1 |
| BUG-004 | Dev 404 logs fallback error | Drop `notFound()` catch-all or wrap in Suspense | S | P3 |
| BUG-005 | Accept-Language q-values | Parse q, sort, skip q=0 | S | P3 |
| BUG-006 | Misleading length messages | A: specific messages | S | P3 |
| BUG-007 | Unknown or wrong-case locale | Case-insensitive redirect, drop bogus 2-letter prefix | S | P3 |
| BUG-008 | Unstyled English 400 | A: branded StatusPage via proxy rewrite | S | P3 |
| BUG-009 | 404 dead end signed out | A: auth-aware CTAs, shared header/footer | S | P1 |
| BUG-010 | Double alerts, layout shift | A (+B for validation): one slot, top-anchored | S | P1 |
| BUG-011 | Bad cookie never cleared | try/catch around `auth()`, clear cookie | S | P2 |
| BUG-012 | ImageFallback splits emoji | `Array.from` / `Intl.Segmenter` | S | P3 |
| BUG-013 | Auth.js redirects drop locale | Localised `redirectTo` | S | P3 |
| BUG-014 | Border contrast, thin focus | A: `--color-field-edge` plus 3px ring | S | P1 |
| BUG-015 | Touch targets under 44px | C: 44px toggle plus Sign in / Create tabs | S | P2 |
| O1 | No language/theme switcher | A (collapses to C on narrow) | M | P1 |
| O2 | Get started goes to sign-in | A: goes to register plus "I have an account" | S | P1 |
| O3 | No forgot password / verification | A: reset link by email | L | P2 |
| O4/O11 | `no-store` on static pages | Verify in prod build, fix headers | S | P2 |
| O5 | No security headers | `headers()` in `next.config.ts` | S | P2 |
| O6 | `session/continue` ignores Accept-Language | Share `preferredLocale` | S | P3 |
| O7 | Unbranded signout | A: branded `pages.signOut` | S | P3 |
| O9 | RTL field alignment | A: right-align values | S | P3 |
| O10 | Hebrew footer mixed script | A: new copy plus `text-wrap: balance` | S | P3 |
| O12 | Redundant hint and error | A: error replaces hint | S | P3 |
| O13 | `safeNext` control chars | Reject control chars and backslashes | S | P2 |
| O15 | No skip link | Add skip link | S | P3 |

---

## User-facing items (options and recommendation)

### BUG-001 Stale cookie flashes the shell and loses the destination
- Current: 200 plus authenticated shell, then meta-refresh to bare `/signin`.
- A. Silent redirect with `?next`. Smallest change. No explanation for the user.
- B. Neutral skeleton shell while the server decides. Hides the broken avatar/tab bar, but still flashes app chrome and still loses `?next`.
- **C (recommended).** Redirect to `/{locale}/signin?next=...&reason=expired` and show an info banner. Includes A's mechanics, explains what happened, stops log spam (BUG-011).
- Implementation: `src/lib/dal.ts` (`requireUser` redirects with locale and `next`, via a Route Handler such as `src/app/api/session/clear/route.ts` that deletes both `authjs.session-token` and `__Secure-authjs.session-token`), `src/proxy.ts` (optionally decode the JWT with `next-auth/jwt` `getToken` instead of cookie presence), `src/app/[lang]/signin/page.tsx` (render banner when `reason=expired`).

### BUG-003 Enumeration and brute force
- Current: distinct `googleAccount` / `emailTaken` messages, no limit.
- A. One generic error. Fully non-enumerating, but Google-only users get stuck.
- **B (recommended).** Generic "Email or password is incorrect." plus an always-shown hint "Signed up with Google? Use Continue with Google above."
- C. Add a rate-limit state ("Too many attempts. Try again in 15 minutes."). Required alongside B.
- Register: identical response for new and existing emails. Short term, neutral copy (`registerFailed`). Long term, a "Check your inbox" screen for every submission (needs email provider, see O3). Existing owners receive a "someone tried to register" email.
- Implementation: `src/app/actions.ts` (merge error codes, add limiter keyed on IP plus lowercased email, 5 tries per 15 min, DB table or Upstash), `src/auth.ts` (run a dummy scrypt hash when the user does not exist so timing is equal).

### BUG-006 Length messages
- **A (recommended).** Add `nameTooLong`, `passwordTooLong`, `emailTooLong` keys and map them in `src/app/actions.ts:104-108`. Keep HTML `maxLength`.
- B. Live character counter. Over-engineered.

### BUG-008 Malformed URL 400
- Current: framework default page.
- **A (recommended).** Branded StatusPage (404 layout, code 400, "That link looks broken."). In `src/proxy.ts` wrap `decodeURIComponent(pathname)` in try/catch and `NextResponse.rewrite` to `/{locale}/bad-request` (page returns 400 via `unstable_rethrow`-free metadata or a route handler).
- B. Silent redirect home. Rejected: user never learns why.

### BUG-009 404 dead end
- Current: single "Back to my fridge" CTA, no header, title "FoodAdviser".
- **A (recommended).** Shared PublicHeader/Footer, empty-fridge art, auth-aware CTAs (signed out: "Go to home" primary plus "Sign in" ghost; signed in: "Back to my fridge"), tab title "Page not found".
- B. Big numeral with small text links. Small targets (BUG-015).
- C. Header plus one Home button. Loses the signed-in shortcut.
- Implementation: `src/app/[lang]/not-found.tsx` (read `getCurrentUser()` inside Suspense), new `src/components/status-page.tsx`, `meta.notFound` string.

### BUG-010 Double alerts and shift
- Current: two `role=alert` regions, card re-centres.
- **A (recommended).** One reserved `aria-live="polite"` slot at the top of the card. The newest message replaces the old one. Clear `?error` from the URL after render (`router.replace`). Card pinned at about 12vh from top: in `src/components/auth-card.tsx` change `items-center` to `justify-start pt-[12vh]`.
- **B (recommended in addition, for validation errors).** Field-level inline errors with `aria-invalid` and `aria-describedby`.
- C. Error above the button. Card still grows.

### BUG-014 Contrast and focus
- **A (recommended).** `globals.css`: `--color-field-edge: light-dark(#7f948d, #62797d);` (3.22:1 on white, 3.49:1 on dark card). `styles.ts` `fieldClass`: `border-field-edge focus:border-basil focus:ring-3 focus:ring-basil/30` (keep `focus:outline-none` only because the ring replaces it).
- B. Filled field plus 2px focus border. A fill alone does not reach 3:1.
- C. Keep border, add underline. Fails 1.4.11 at rest.

### BUG-015 Touch targets
- A. 44px toggle plus padded text links (invisible padding regresses easily).
- B. 44px toggle plus footer as ghost button (second button in a calm card).
- **C (recommended).** 44px toggle (`size-11`, `-me-2` to keep alignment) plus a Sign in / Create account segmented control (42px) at the top of the card, replacing the footer link. Also solves O2. Wordmark link gets `py-2 -my-2`.

### O1 Language and theme switcher
- Current: none.
- **A (recommended).** Header: language pill (globe, code, chevron) plus theme icon button; below 430px they collapse into one "display" menu (C).
- B. Footer links only. Weak on mobile.
- C. Single display menu.
- Implementation: new `src/components/public-header.tsx` and `public-footer.tsx`; language writes the existing `LOCALE_COOKIE` and navigates to the same path with a new prefix; theme sets `data-theme` plus a cookie read in layout (inline script to avoid flash, `src/components/inline-script.tsx` already exists).

### O2 Get started goes to sign-in
- **A (recommended).** "Get started" goes to `/register`; add a quiet text link "I already have an account" next to it; header keeps Sign in. With the auth tabs a wrong click costs one tap.
- B. Two equal buttons. Competes with the header.
- C. Keep, rely on tabs.
- File: `src/app/[lang]/page.tsx` (`PrimaryCta`, `StartButton` href).

### O3 Forgot password / verification
- **A (recommended).** "Forgot password?" under the password label, a reset page, and a generic confirmation ("If an account exists for {email}, a reset link is on its way."). Needs email provider (Resend or similar), token table, and rate limit. Effort L.
- B. Magic link / code login.
- C. Defer.

### O7 Sign-out page
- **A (recommended).** `pages: { signOut: "/signout" }` rendering `AuthCard` with "Sign out?" / "Sign out" / "Stay signed in".
- B. Settings-only POST. GET stays reachable.

### O9 RTL fields
- **A (recommended).** Keep `dir="ltr"`, add `rtl:text-right` on email/password inputs so value aligns with the right-aligned label.
- B. `dir="auto"`. Alignment jumps between empty and filled.

### O10 Hebrew footer
- **A (recommended).** New copy (below) and `text-wrap: balance` on the lead (`text-balance`) in `auth-card.tsx`.
- B. Keep copy, wrap brand in `<bdi>`.

### O12 Hint plus error
- **A (recommended).** The error replaces the hint in the same one-line slot (`auth-forms.tsx`). No layout shift.
- B. Live requirement ticks.

---

## Technical fixes

| Issue | File | Fix |
|---|---|---|
| BUG-002 | `src/app/[lang]/layout.tsx`, `src/proxy.ts` | `dynamicParams = false` plus `generateStaticParams`; `hasLocale(lang) \|\| notFound()`; add `src/app/robots.ts` and `sitemap.ts`. Dotted non-locale paths then get a real 404. |
| BUG-004 | `src/app/[lang]/[...rest]/page.tsx` | Remove the catch-all calling `notFound()` under `cacheComponents`, or wrap in Suspense; let Next's unmatched-route handling render `not-found.tsx`. |
| BUG-005 | `src/proxy.ts` `preferredLocale` | Parse `q` (default 1), drop `q=0`, stable sort desc, first supported base tag; keep `iw` to `he`. |
| BUG-007 | `src/proxy.ts` | Lowercase compare and redirect `/EN/x` to `/en/x`; if the first segment matches `/^[a-z]{2}$/i` and is unsupported, redirect to `/{preferred}` plus the rest, dropping the bogus prefix. |
| BUG-011 | `src/lib/dal.ts:27`, `src/auth.ts` | `try { await auth() } catch { return null }`; custom Auth.js `logger.error` to silence `JWTSessionError`; clear the cookie from the BUG-001 route. |
| BUG-012 | `src/components/smart-image.tsx:29` | `Array.from(title.trim())[0] ?? "?"` (or `Intl.Segmenter` for ZWJ clusters). |
| BUG-013 | `src/auth.ts:44`, `src/app/actions.ts` | Pass `redirectTo: localizePath(next, locale)`; thin `/api/auth/error` wrapper that reads `NEXT_LOCALE`. |
| O4/O11 | deployment | Check `next build && next start`; if `no-store` persists, keep `cookies()`/`headers()` inside Suspense leaves only. |
| O5 | `next.config.ts` | `poweredByHeader: false`; `headers()`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy`, HSTS in prod; later nonce CSP in proxy. |
| O6 | `src/app/api/session/continue/route.ts` | Use shared `preferredLocale` (move to `src/i18n/negotiate.ts`). |
| O13 | `src/i18n/config.ts` `safeNext` | Reject `/[\x00-\x1f\\]/`, require a single leading slash, no `//`. |
| O15 | `src/app/[lang]/layout.tsx` | Skip link `href="#main"` with `sr-only focus:not-sr-only`, `id="main"` on each `<main>`. |
| O16 (static) | recipe form, `updateRecipe`, `createFridgeItem` | Field-specific error codes; typed errors for ownership failures rendered through `error.tsx` with StatusPage. |
| O8 | dev only | Cold-compile latency; verify in prod. |

---

## Preferred broader GUI changes (signed-out)

1. **PublicHeader/PublicFooter** on landing, sign-in, register, 404, 400, sign-out: wordmark, language pill, theme icon, Sign in button; footer with copyright, language links, theme toggle.
2. **AuthCard v2**: Sign in / Create account tabs, one `aria-live` message slot, card anchored near the top, optional "Forgot password?".
3. **Field contrast and focus ring** (`--color-field-edge`, 3px basil ring, 44px password toggle).
4. **StatusPage** component for 404, 400, session ended, sign-out, with auth-aware CTAs and empty-fridge art.
5. **Landing**: Get started to register, "I already have an account", a three-step "how it works" strip (tick, see, cook) under the hero. No new colours; basil primary, tomato for errors only.

---

## UX copy (new or changed)

Keys follow `src/i18n/dictionaries`. `{email}` and `{minutes}` are placeholders. Hebrew uses the app's plural-address style; Russian uses formal "вы".

| Key | EN | HE | RU |
|---|---|---|---|
| `auth.sessionEnded` | Your session ended. Sign in to pick up where you left off. | ההתחברות שלך הסתיימה. מתחברים שוב וממשיכים מאותה נקודה. | Сеанс завершён. Войдите снова, чтобы продолжить с того же места. |
| `auth.errors.invalid` (unchanged) | Email or password is incorrect. | האימייל או הסיסמה שגויים. | Неверная эл. почта или пароль. |
| `auth.errors.googleHint` | Signed up with Google? Use “Continue with Google” above. | נרשמתם עם Google? אפשר להשתמש ב“המשך עם Google” למעלה. | Регистрировались через Google? Нажмите «Продолжить с Google» выше. |
| `auth.errors.tooMany` | Too many attempts. Try again in 15 minutes. | יותר מדי ניסיונות. כדאי לנסות שוב בעוד 15 דקות. | Слишком много попыток. Повторите через 15 минут. |
| `auth.errors.registerFailed` | We couldn't create this account. Try signing in, or use a different email. | לא הצלחנו ליצור את החשבון. אפשר להתחבר, או לנסות אימייל אחר. | Не удалось создать аккаунт. Попробуйте войти или используйте другую почту. |
| `auth.errors.passwordShort` | Use at least 8 characters. | הסיסמה צריכה להכיל לפחות 8 תווים. | Пароль должен содержать не менее 8 символов. |
| `auth.errors.nameTooLong` | Use 80 characters or fewer for your name. | השם יכול להכיל עד 80 תווים. | Имя — не более 80 символов. |
| `auth.errors.passwordTooLong` | Use 200 characters or fewer for your password. | הסיסמה יכולה להכיל עד 200 תווים. | Пароль — не более 200 символов. |
| `auth.errors.emailTooLong` | That email address is too long. | כתובת האימייל ארוכה מדי. | Адрес эл. почты слишком длинный. |
| `auth.tabSignIn` / `auth.tabRegister` | Sign in / Create account | התחברות / יצירת חשבון | Вход / Регистрация |
| `auth.noAccount` (HE changed) | New to FoodAdviser? | עדיין אין לך חשבון? | Впервые в FoodAdviser? |
| `auth.signInLead` (HE changed) | Your fridge and saved meals are private to your account. | המקרר והארוחות שלך פרטיים לחלוטין. | Ваш холодильник и сохранённые блюда видны только вам. |
| `auth.checkInbox.title` | Check your inbox | בדקו את תיבת הדואר | Проверьте почту |
| `auth.checkInbox.body` | We sent a link to {email}. Open it to finish creating your account. | שלחנו קישור אל {email}. פותחים אותו כדי להשלים את יצירת החשבון. | Мы отправили ссылку на {email}. Откройте её, чтобы завершить регистрацию. |
| `auth.forgot` | Forgot password? | שכחתם סיסמה? | Забыли пароль? |
| `auth.reset.title` | Reset your password | איפוס הסיסמה | Сброс пароля |
| `auth.reset.lead` | Enter your email and we'll send a reset link. | מזינים את האימייל ונשלח קישור לאיפוס. | Введите почту — мы пришлём ссылку для сброса. |
| `auth.reset.button` | Send reset link | שליחת קישור לאיפוס | Отправить ссылку |
| `auth.reset.sent` | If an account exists for {email}, a reset link is on its way. | אם קיים חשבון עבור {email}, קישור לאיפוס בדרך אליכם. | Если аккаунт для {email} существует, ссылка уже отправлена. |
| `auth.signOut.title` | Sign out? | להתנתק? | Выйти из аккаунта? |
| `auth.signOut.body` | Your fridge stays saved. You can sign back in any time. | המקרר שלך נשאר שמור. אפשר להתחבר שוב בכל רגע. | Ваш холодильник сохранится. Вернуться можно в любой момент. |
| `auth.signOut.confirm` / `.stay` | Sign out / Stay signed in | התנתקות / להישאר מחוברים | Выйти / Остаться |
| `notFound.title` (unchanged) | This page isn't in the fridge. | הדף הזה לא נמצא במקרר. | Этой страницы нет в холодильнике. |
| `notFound.body` (changed) | The link may be broken, or the page was removed. | ייתכן שהקישור שבור או שהדף הוסר. | Ссылка могла устареть, или страницу удалили. |
| `notFound.home` | Go to home | לדף הבית | На главную |
| `notFound.back` (signed in, unchanged) | Back to my fridge | חזרה למקרר שלי | Вернуться к холодильнику |
| `meta.notFound` | Page not found | הדף לא נמצא | Страница не найдена |
| `badRequest.title` | That link looks broken. | הקישור הזה נראה שבור. | Эта ссылка выглядит повреждённой. |
| `badRequest.body` | Part of the address isn't valid. Start again from the home page. | חלק מהכתובת אינו תקין. אפשר להתחיל מדף הבית. | Часть адреса недопустима. Начните с главной страницы. |
| `public.language` / `public.theme` | Language / Theme | שפה / ערכת נושא | Язык / Тема |
| `public.light` / `dark` / `system` | Light / Dark / System | בהיר / כהה / לפי המכשיר | Светлая / Тёмная / Как в системе |
| `landing.haveAccount` | I already have an account | כבר יש לי חשבון | У меня уже есть аккаунт |
| `landing.steps.1` | Tick what you have | מסמנים מה יש | Отметьте, что есть |
| `landing.steps.2` | See what you can cook | רואים מה אפשר לבשל | Узнайте, что можно приготовить |
| `landing.steps.3` | Cook, or shop for the gap | מבשלים, או משלימים מה שחסר | Готовьте или докупите недостающее |
| `a11y.skipToContent` | Skip to content | דלגו לתוכן | Перейти к содержимому |

`auth.errors.googleAccount` and `emailTaken` become unused once BUG-003 B ships; remove them from the `Dictionary` type.
