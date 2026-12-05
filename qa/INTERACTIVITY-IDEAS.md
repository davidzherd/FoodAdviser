# FoodAdviser: making it feel 3D, tactile and app-like

Research only, no code changed. Effort: S under half a day, M 1-3 days, L a week or more. Paths relative to `A:\Projects\FoodAdviser`.

## What exists today (why it reads as flat)

- Tokens (`src/app/globals.css`): a "fridge" palette (frost, shelf, card, basil, tomato, yolk), `light-dark()` theming, Bricolage/Instrument fonts. Good identity, but surfaces are all flat fills: `bg-card` on `bg-frost`, 1px `border-shelf`, almost no shadows or highlights.
- `src/components/styles.ts`: buttons change only color on hover (`transition-colors`). No pressed state, no depth, no elevation scale.
- `app-nav.tsx`: a standard 4-tab bar with a pale pill behind the active icon. The pill does not slide between tabs. Desktop nav is pills.
- `drawer.tsx`: already very good (native `<dialog>`, Web Animations, drag-to-close with velocity and rubber-band, iOS easing). This is the best interaction in the app and the pattern to copy elsewhere.
- `meals/page.tsx`: server-rendered grid. The only motion is `group-hover:scale-[1.03]`, which does not exist on touch. Cards are plain rounded images.
- `recipes/[id]/page.tsx`: a hero image with no connection to the card tapped to reach it.
- `fridge-picker.tsx`: a debounced save plus `useTransition`. Toggling an ingredient gives only a checkmark, with no feedback moment.
- `globals.css` has a global reduced-motion clamp (0.01ms), which is a good base. All new motion should still be written so it degrades gracefully, not just be clamped.
- No animation library in `package.json`. React 19.3 plus Next 16.5 ships `<ViewTransition>` (see `node_modules/next/dist/docs/app/guides/view-transitions.md`, which needs no config). That is the biggest free win available.

Design direction in one line: a "physical fridge" metaphor. Shelves with a lit top edge and a soft cast shadow, glass-like frosted bars, cards that sit on shelves and lift when touched, and food that moves with weight (springs, not linear fades).

---

## 1. Quick wins: depth and tactility (CSS only)

### 1.1 Elevation scale and layered "soft shadow" tokens (S)
- What: define 3 to 4 elevation tokens in `@theme` (`--shadow-rest`, `--shadow-lift`, `--shadow-float`, `--shadow-inset`). Each is a multi-layer shadow (a tight 1px contact shadow, a mid blur, a wide faint ambient) tinted with ink via `color-mix(in oklab, var(--color-shade) 12%, transparent)`, not pure black. Add a 1px inner top highlight (`inset 0 1px 0 rgb(255 255 255 / .6)`, lower alpha in dark) so surfaces look lit from above.
- Where: cards (meal card, ideas cards, settings groups), drawer panel, tab bar, header.
- Why: the single highest-impact change for "3D". The current UI has hairline borders only.
- Sketch: Tailwind 4 `@theme { --shadow-lift: 0 1px 0 rgb(255 255 255/.5) inset, 0 1px 2px ..., 0 8px 24px -8px ...; }` then `shadow-lift`. Dark mode gets stronger shadows plus a faint 1px lighter top border, since shadows disappear on dark.
- A11y: purely visual. Do not rely on shadow alone for focus or state. Keep borders where contrast is needed (form fields already use `field-edge`).

### 1.2 Pressable buttons ("keycap" press) (S)
- What: primary and dark buttons get a bottom edge in a darker shade (`box-shadow: 0 3px 0 var(--color-basil-deep)`), a top highlight, and on `:active` translate down 2px while the edge shrinks to 1px. Ghost buttons get a subtle lift on hover and a scale to 0.97 on active.
- Where: `buttonClass` in `styles.ts` (one edit covers the whole app), `SaveMealButton`, filter chips, `DrawerActions` (already `active:scale-95`).
- Why: gives instant physical feedback, the gap between website and native or game UI. Duolingo-style chunky buttons are the reference.
- Sketch: `active:translate-y-0.5 active:shadow-[0_1px_0_...]` plus `transition-[transform,box-shadow] duration-100`. Add `touch-manipulation` to remove tap delay.
- A11y: movement is only 2px, so no reduced-motion issue. Keep a visible `:focus-visible` ring (already defined).

### 1.3 Frosted-glass bars with real depth (S)
- What: tab bar and header get `backdrop-blur-xl backdrop-saturate-150`, a translucent card color, and a lit top border. Make the tab bar a floating "dock" (inset 12px from the edges, rounded-3xl, `shadow-float`) instead of an edge-to-edge strip. Content scrolls under it.
- Where: `MobileTabBarView` in `app-nav.tsx`, header in `(app)/layout.tsx`.
- Why: floating iOS or Android-style dock reads as a layer above the page, creating z-depth. Needs `pb-nav` bumped a little.
- A11y: keep text contrast over the blur at 4.5:1 (use a 85 to 90% opaque fill). Provide a `@media (prefers-reduced-transparency: reduce)` fallback to a solid fill.

### 1.4 Card tilt and lift on hover and touch (S for lift, M for tilt)
- What: meal cards lift (`-translate-y-1`, shadow goes rest to lift) on hover and focus-visible, and press down on `:active`. Optional pointer-tracking tilt: rotateX/rotateY up to 6 degrees toward the pointer with a moving glare gradient.
- Where: `MealCard` in `meals/page.tsx`, ideas cards, cookbook cards.
- Sketch (tilt): a tiny client wrapper `<Tilt>` that sets `--rx/--ry/--gx/--gy` CSS variables on `pointermove` (rAF-throttled) and CSS does `transform: perspective(700px) rotateX(var(--rx)) rotateY(var(--ry))` with `transform-style: preserve-3d`. Put the image at `translateZ(0)` and the byline chip and heart at `translateZ(20px)` so they float. About 40 lines, no dependency.
- Hover-capable only: wrap in `@media (hover: hover) and (pointer: fine)`. On touch, use the press-down scale instead. Alternative on mobile: `DeviceOrientation` parallax, which is optional and needs a permission prompt on iOS, so skip it.
- A11y: tilt is decorative. Disable under `prefers-reduced-motion`. Do not tilt while keyboard focused.

### 1.5 Image depth: inner highlight, gradient scrim, and parallax hero (S)
- What: a `ring-1 ring-inset ring-white/10` plus a bottom gradient scrim on card images so titles can overlay them (magazine or game-card look). On the recipe hero, a scroll-driven slight parallax and zoom-out.
- Sketch: CSS scroll-driven animation: `animation: hero-parallax linear both; animation-timeline: scroll(root); animation-range: 0 400px;` with `@keyframes { to { transform: translateY(40px) scale(1.08) } }`. Wrap in `@supports (animation-timeline: scroll())`. Chromium and Safari 26 support it. Firefox does not yet, so it degrades to static.
- A11y: gate in `@media (prefers-reduced-motion: no-preference)`.

### 1.6 Textured and layered background (S)
- What: a very subtle radial "light from the fridge door" gradient on `body` (top-center a bit brighter) plus a 2 to 3% noise or grain overlay. A faint shelf-line pattern behind the fridge page.
- Why: the flat `bg-frost` is the main thing that makes pages look empty. Keep it subtle so cards still pop.
- A11y: none significant. Keep grain under 3% so it does not hurt text contrast.

---

## 2. Motion and transitions

### 2.1 Shared-element morph from card to recipe hero (M) - HIGH VALUE
- What: tapping a meal card makes its image fly and grow into the recipe hero, and the title morphs too. Back reverses it.
- How: React's built-in `<ViewTransition name={`meal-${id}`} share="morph" default="none">` around the card image in `MealCard` and around the hero container in `recipes/[id]/page.tsx`. Next 16 docs: works in App Router with no config, and `<Link>` navigations are transitions already. The local `Link` wrapper (`src/components/link.tsx`) must keep using `next/link` internally. Verify that it does.
- Caveat from the docs: the morph only pairs if the destination renders in the same commit (prefetched). The recipe page is wrapped in `<Suspense fallback={<RecipeSkeleton/>}>`. Give the skeleton the same named `ViewTransition` on its hero box, or make the hero part outside the Suspense, so a pair always forms. Names must be unique per page (use the meal id).
- Cost: zero deps. Falls back to normal navigation in unsupported browsers.
- A11y: the browser honors nothing automatically, so add `@media (prefers-reduced-motion: reduce) { ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation: none !important; } }`. RTL: the morph is geometric so it is direction-agnostic.

### 2.2 Directional page transitions (forward slides in, back slides out) (M)
- What: drill-downs (meals to recipe, fridge to add-items page) slide from the inline-end, going back slides the other way. Tab switches crossfade with a slight scale.
- How: `addTransitionType('nav-forward' | 'nav-back')` and `<ViewTransition enter={{ 'nav-forward': 'slide-in', ... }}>` per the Next guide (step 3). Next's browser back button does not trigger transitions, so use an in-app back button that calls `router.back()` inside a transition, as the guide recommends.
- RTL: define slide keyframes with logical direction, e.g. `translateX(calc(var(--dir) * 40px))` where `--dir` is `1` in LTR and `-1` in `:dir(rtl)`. Do not hardcode left or right. This is the number-one thing to get wrong for Hebrew.
- A11y: reduced motion becomes a plain crossfade (opacity only) or nothing.

### 2.3 Sliding tab indicator (S)
- What: the pale pill behind the active tab glides between tabs (with a small overshoot) instead of snapping.
- Sketch: a single absolutely positioned element in the `<ul>` whose `translate` is driven by active index, `transition: translate 350ms cubic-bezier(.34,1.56,.64,1)`. Use `inset-inline-start` plus `translate: calc(var(--i) * 100% * var(--dir))`, or CSS Anchor Positioning (Chromium and Safari 26) with a fallback. Alternative with no layout math: `<ViewTransition name="tab-pill">` on the active pill, so it morphs by itself.
- Add an icon "pop": the active icon does a 1.0, 1.25, 1.0 scale keyframe and the label gets heavier.
- A11y: keep `aria-current="page"`. The animation is decorative.

### 2.4 Staggered list entrances and optimistic item animations (S)
- What: grids and lists fade and rise in sequence (30 to 40ms stagger, cap at about 12 items so a long page does not wait).
- Sketch: CSS only: `.stagger > * { animation: rise .45s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 35ms) }` with `style={{'--i': Math.min(index, 12)}}` set in the server component. Use `@starting-style` for items added to the DOM (new fridge item, "Show more" results) so they animate in without JS.
- Also: `<ViewTransition>` on list items gives FLIP-style reflow when items are removed or reordered (e.g. removing a fridge item, others slide up).
- A11y: wrap in `no-preference`. Never delay content that has focus.

### 2.5 Springy easing everywhere (S, optional lib)
- What: replace `ease` and `ease-out` with `linear()` spring curves, which are CSS-native, for press, pop, and drawer settle. Example overshoot: `--ease-spring: linear(0, .22 5%, .66 13%, 1.06 24%, 1.15 30%, 1.04 45%, .99 60%, 1)`. Add `--ease-spring` as a Tailwind theme token.
- Library question: `motion` (the Framer Motion successor, about 4 to 6 kB for `animate()`/`useAnimate` mini build, about 18 kB for the `motion` component) is worth it only if you add true physics gestures (see 3.2, 3.4) or drag-to-reorder. For everything above, CSS `linear()` springs, View Transitions, and the existing Web Animations drawer code are enough. Recommendation: stay dependency-free for the first two phases, and add `motion` later if swipe cards or Tinder-style ideas need velocity springs.
- A11y: the same reduced-motion guard. Overshoot should be small on anything that carries text.

### 2.6 Drawer polish (S)
- The drawer is already native-quality. Add: the page behind scales to 0.96 and rounds its corners (iOS "sheet depth"), via a `data-sheet-open` attribute on `<html>` that `main` and the header transition on. Snap points (half height and full) for the new item picker, using the existing drag code with 2 resting positions. Overscroll-to-dismiss when the content is scrolled to the top.
- A11y: keep the focus trap, which `<dialog>` already gives you.

### 2.7 Skeleton to content reveal (S)
- Use the Next guide's Suspense reveal pattern: skeleton fades out with a slight scale while content slides up, plus a shimmer on skeletons instead of plain `animate-pulse`.

---

## 3. App-like patterns

### 3.1 Bottom tab bar upgrade plus center action (S to M)
- The bar exists. Upgrades: floating dock (1.3), sliding indicator (2.3), a raised center "+" or "cook" button (a floating action button that opens the add-to-fridge picker), scroll-direction auto-hide (hide on scroll down, show on scroll up, keep it visible near the page end), and re-tapping the active tab scrolls to top or pops to the root.
- Haptic tick on tab change (see 3.4).
- RTL: with a center FAB use `grid-cols` plus logical order, so tab order mirrors automatically. Do not use `left/right` positioning.

### 3.2 Swipe gestures on list rows (M)
- What: fridge item rows swipe toward the inline-start to reveal "Used up" and "Remove", and toward the inline-end to "Add to cook with" (the existing `picked` concept). Meal cards swipe to save. This is the iOS Mail pattern.
- Sketch: a `<SwipeRow>` component reusing the Drawer's pointer-capture logic (the code already tracks velocity), translating the row with a rubber-band past the threshold and snapping with a spring. Use `touch-action: pan-y` so vertical scroll keeps working. Fall back to visible buttons or a long-press menu for keyboard and desktop users.
- RTL: swipe direction semantic, "toward the end" must flip. Compute `dir = getComputedStyle(el).direction`.
- A11y: swipe must never be the only way. Keep the existing buttons or a menu reachable by keyboard, and announce results via `aria-live` (the app already uses it).

### 3.3 Pull-to-refresh (M)
- What: pull down on meals, ideas, and fridge to refresh data (`router.refresh()` inside a transition) with a branded indicator (a pan or fridge-door opening).
- Sketch: a gesture on window scroll at `scrollY === 0`, only when `(pointer: coarse)`. Set `overscroll-behavior-y: contain` on the page and disable the browser's native pull-to-refresh where installed as a PWA. Show a rotating icon driven by pull distance.
- Honest note: on the web this conflicts with the browser's native refresh in mobile Chrome, so it is only really good in standalone PWA mode. Do this after the PWA manifest (3.6). Medium value.
- A11y: provide a visible "Refresh" control for non-touch and screen readers.

### 3.4 Haptics (S)
- What: `navigator.vibrate(8)` on toggle, 15ms on add, `[10, 40, 10]` on success or "meal cooked", 30 on error. A tiny `haptic('tick' | 'success' | 'warn')` helper in `src/lib/haptics.ts` that no-ops when unsupported.
- Reality check: `navigator.vibrate` works on Android Chrome and Firefox and not on iOS Safari (no Vibration API). iOS 17.4+ Safari does produce a light haptic when a native `<input type="checkbox" switch>` is toggled, which is a neat free trick for settings toggles. So expect Android only for custom haptics.
- A11y and settings: add a "Haptics and sounds" toggle in Settings (off by default if `prefers-reduced-motion`), and respect `navigator.userActivation` (vibrate needs a user gesture).

### 3.5 Bottom sheets used more widely (S)
- Reuse `Drawer` for: sort and filter in meals (replace the long chip row with a filter button plus sheet), serving size, "I cooked this" confirmation, ingredient substitutions, and the fridge item detail (quantity, expiry). The primitives (`DrawerOptions`, `DrawerMenu`, `DrawerActions`) already exist, so this is mostly wiring.
- Add a non-modal "mini player" style sheet pinned above the tab bar for an active cooking session (see 4.3).

### 3.6 PWA install and standalone feel (M)
- Manifest, icons, `theme-color` per scheme, `display: standalone`, safe-area handling (already partly there), a splash screen, and `viewport-fit=cover`. Disable text selection and the tap highlight on UI chrome (`user-select: none` on buttons and tabs, tap highlight is already off). Add `overscroll-behavior: none` on the body in standalone mode.
- Also: an offline shell (service worker) for the cookbook and the current fridge, so the app opens in a store with no signal, which is a real use case for a groceries app.

### 3.7 Sticky "add to fridge" bottom bar (fits the in-progress rework) (S to M)
- See section 5. Summary: the selection bar rises from the bottom with a spring, shows live count and thumbnails of the picked items, and the count badge bounces on every add.

### 3.8 Native-feeling details (S)
- `scroll-snap` carousels with `scroll-snap-type: x mandatory` for category rows and `scroll-padding-inline`. `content-visibility: auto` on long grids. `touch-action: manipulation` globally on interactive elements. `100dvh` everywhere (the Drawer already does this). Large 44px+ hit areas. Respect `env(safe-area-inset-*)` on the new bottom bar.

---

## 4. Game-like and gamification

Keep it playful but optional. A "Settings: Playful mode (animations, sounds, streaks)" toggle lets calm users opt out. Data model sketch (Drizzle): `cook_log(user_id, recipe_id, cooked_at)`, `user_stats(user_id, xp, streak_days, last_cooked_on)`, `achievement(user_id, key, unlocked_at)`. Compute streak and XP on the server action that logs a cook, so nothing can be faked on the client.

### 4.1 "I cooked this" button with confetti (M for logging, S for confetti) - HIGH VALUE
- What: a prominent button on the recipe page. Tapping it logs a cook, shows a burst of confetti (ingredient emoji, so tomatoes and basil, in brand colors), the button morphs to a check, an XP toast floats up ("+25 XP"), and optionally asks "remove used ingredients from the fridge?" in a bottom sheet (this is the real utility hook, and it links cooking to the fridge state).
- Confetti sketch with zero deps: spawn about 24 absolutely positioned spans with CSS variables for random angle, distance, and rotation, animated with a single keyframe, removed on `animationend`. About 40 lines. The `canvas-confetti` lib is about 6 kB if you want it, which is not worth it here.
- A11y: the status is announced via `aria-live="polite"` ("Cooked. 25 XP earned."). Skip the particles under reduced motion but keep the toast.

### 4.2 Cooking streak and weekly goal (M)
- A flame or pan icon with the day streak in the header or on the fridge page, a 7-dot week strip (filled for days cooked), and a gentle "streak freeze" (one miss per week allowed) so it doesn't punish. A tiny milestone animation at 3, 7, 30 days.
- A11y: show streaks as text, not only color or icon. Do not use shame-based copy. Localize all copy (en/he/ru), and use the existing i18n plural helpers.

### 4.3 Guided "cook mode" (L) - the best game-like feature
- What: full-screen step-by-step view for a recipe: one step per card, swipe or tap through, big text, a progress ring, built-in timers parsed from step text ("simmer 10 minutes" becomes a tappable timer chip), and the screen kept awake via `navigator.wakeLock.request('screen')`. Finishing triggers 4.1.
- Why: this is the mobile-native behavior that most distinguishes an app from a recipe website, and it makes the "cooking" part feel like completing levels.
- A11y: large targets, announce step changes, timers use `role="timer"` plus a vibration or sound alert, and RTL swipe direction flips.

### 4.4 Fridge "shelves" visual (M to L) - ties to the fridge rework
- What: show the fridge as an actual fridge: items are placed on glass shelves (a top lit edge, a cast shadow beneath, a frosted glass look). Category maps to a shelf or drawer: dairy on the top shelf, veg in the crisper drawer, freezer on the bottom. Items sit as little rounded "tokens" or emoji or photo cutouts that can be dragged between shelves. Opening the page plays a "door opens" animation (two panels rotate on the Y axis with `perspective`, about 600ms, then settle).
- Sketch: CSS Grid of shelves, each shelf a flex row with `border-bottom` as the glass plus `box-shadow: 0 10px 12px -8px` as the cast shadow. Door open uses `transform: perspective(1200px) rotateY(-100deg)` with `transform-origin: left` (flip with `:dir(rtl)`, which is a nice RTL detail). Items use the elevation tokens. Possible later: an expiry glow, so items near their date pulse softly amber.
- A11y: the shelf view is a layout. Keep a semantic list under the hood with category headings, plus a "list view" toggle. The door animation is skipped under reduced motion and is shown at most once per session.

### 4.5 Card-flip recipes (S to M)
- What: on a meal card or "ideas" result, tap flips the card (`rotateY(180deg)`, `backface-visibility: hidden`) to show the back: ingredient dots, "you have 6 of 8", time, and a "Cook" button. Tapping the title area still navigates.
- Conflict warning: a flip on tap competes with the navigation tap on `MealCard`. Better placements: the Ideas page, where the back shows what is missing ("buy: eggs, cream"), or a dedicated flip handle or long-press. Do not make every card flip on tap.
- A11y: the back must not be hidden from assistive tech while it is the visible face. Toggle `inert` or `aria-hidden` on the hidden face, make the flip a `<button aria-pressed>`, and for reduced motion, crossfade instead of rotating.

### 4.6 Achievements and badges (M)
- First recipe saved, "Zero waste week" (used items before expiry), "World tour" (5 cuisines, which TheMealDB's `cuisine` field supports directly), "Early bird", "Fridge full" (20 items). Shown as a trophy shelf in Settings or profile, with a glossy 3D-ish medal (CSS conic-gradient plus inset highlights, or small pre-rendered SVGs), a "shine" sweep animation on unlock, and a bottom-sheet unlock moment with confetti.
- A11y: the unlock is announced, and locked badges show their requirement as text.

### 4.7 XP and levels (M)
- Titles by level ("Kitchen Newbie" to "Sous Chef" to "Head Chef"), a progress bar under the avatar, XP for: stocking the fridge, cooking a meal from fridge contents (bonus for using items that are near expiry), trying a new cuisine, writing your own recipe. Keep numbers small and transparent.

### 4.8 Delight micro-moments (S)
- "Add to fridge" item flies in an arc to the fridge tab icon (FLIP via the Web Animations API, 400ms) and the tab icon wiggles. Fridge door "thunk" haptic on add. Empty states with a small animated mascot (a wobbling pan, an empty fridge with a light that flickers on). Item removal makes the tile shrink and fade like it is eaten. All are decorative, so gate them with reduced motion and the playful-mode toggle.

---

## 5. Factoring in the fridge rework (items page, "+" button, all-items picker with category carousel and "add to fridge" bottom bar)

Concrete, specific ideas for the new flow:

1. Fridge page with shelves (4.4) as the home of "what I have". The "+" is a raised circular FAB with the keycap press (1.2), placed on the inline-end, bottom (above the tab bar, honoring safe-area). Tap: the FAB expands into the picker page via a shared-element `<ViewTransition name="fab">` (the circle grows to fill the screen), the same trick as Android's FAB-to-screen container transform.
2. Category carousel in the picker: use `scroll-snap-type: x proximity` chips or big illustrated category cards (emoji or photos, 3D-ish tile with elevation tokens). The active category gets a sliding highlight (like 2.3). Add a vertical lazy grid below with `content-visibility: auto`, because the catalog has many items (the picker pages at 60). Use `scroll-padding-inline` so snapping is RTL-safe (logical properties only).
3. Item tiles as chunky toggle cards: pressed-in state (`inset` shadow plus scale .97) when selected, a green check that draws itself (SVG `stroke-dashoffset`), light haptic tick. Remove the "saving" text status here since the selection is transient and committed with the bar.
4. The "Add to fridge" bottom bar: a floating dock, hidden at zero selected, rising with a spring at one. It shows a stack of up to 3 overlapping thumbnails of the selected items (a mini 3D fan), a count badge that bounces on each change (`key={count}` re-triggers the keyframe), and a primary "Add 4 to fridge" button. Tap: items fly into the fridge icon or the back arrow (the FLIP in 4.8), a success haptic, and the picker closes with the directional transition (2.2) back to the shelf view, where the new items drop onto their shelves with a staggered bounce (2.4 plus `@starting-style`).
5. Undo, not confirm: after adding, show a toast with "Undo" (5s) rather than a blocking dialog. Same for removing items in the swipe row (3.2).
6. Selection reachability: in the picker, selected items stay in the horizontal "tray" inside the bottom bar, so the user can deselect without scrolling back. Use `aria-live` to announce "4 items selected" and keep the bar's button a real `<button>` reachable by Tab.
7. Keep the debounced save logic from `fridge-picker.tsx`, but change the commit semantic to a batch action on the bottom-bar button, which removes the "saving..." ambiguity and makes optimistic UI (`useOptimistic`) straightforward in React 19.

---

## Top 5 to do first

1. **Elevation tokens, pressable buttons and lit surfaces (1.1 + 1.2 + 1.6), S.** One afternoon, edits mostly in `globals.css` and `styles.ts`, and it changes the feel of every screen at once. This directly answers "looks flat".
2. **View Transitions: card-to-recipe morph, plus directional slide, plus Suspense reveal (2.1 + 2.2 + 2.7), M.** Built into the installed React 19.3 and Next 16.5 with no deps. This is the biggest "native app" jump, and the guide in `node_modules/next/dist/docs/app/guides/view-transitions.md` is the recipe. Do RTL-safe direction variables from day one.
3. **Floating frosted tab bar with a sliding, springy indicator, plus bouncing "add to fridge" bottom bar and FAB (1.3 + 2.3 + 3.1 + section 5), S to M.** Lands alongside the fridge rework already in progress, so the effort overlaps. It adds the haptic helper (3.4) at the same time for a cheap tactile layer on Android.
4. **"I cooked this" with confetti, XP toast and "use up ingredients" sheet (4.1), M.** The smallest feature that makes the app feel like a game, and it has real utility (it updates the fridge). It lays the data model (`cook_log`, stats) for streaks and achievements later.
5. **Fridge shelves visual with door-open entrance (4.4), M to L.** The signature "this is not a website" moment and the strongest brand idea (the palette is already "inside the fridge"). Do it after the rework's page structure settles. Ship a plain list toggle with it for accessibility.

Next up after those: swipe rows (3.2), cook mode with timers and wake lock (4.3), streaks (4.2), card flip on the Ideas page (4.5), PWA manifest (3.6) followed by pull-to-refresh (3.3).

## Cross-cutting rules

- **Reduced motion:** the existing global clamp turns durations to 0.01ms, which still lets transforms jump to their end state and leaves View Transitions, confetti particles, and tilt in place. Add explicit `@media (prefers-reduced-motion: reduce)` blocks: disable `::view-transition-*` animations, tilt, parallax, shelf door, and particles. Keep state changes (color, check marks) because they carry meaning. Also respect `prefers-reduced-transparency` and `prefers-contrast: more` for glass bars.
- **RTL (Hebrew):** use logical properties only (`ms-*`, `ps-*`, `start-*`, `end-*`, `inset-inline-*`). Mirror every directional animation with a `--dir` variable (`:dir(rtl) { --dir: -1 }`). Swipe semantics follow the writing direction ("toward the end"). 3D door hinge flips sides. Progress bars fill from the inline-start. Icons that imply direction (arrows, chevrons) must flip, while checkmarks and logos must not.
- **Performance:** animate only `transform` and `opacity` (plus `filter` sparingly). Use `will-change` only during an active gesture. Cap stagger counts. 3D tilt only on hover-capable devices. Test on a mid Android phone, since `backdrop-filter` blur over a scrolling image grid is the most common jank source, so use it on the bar only, not on every card.
- **Playful-mode setting:** confetti, sounds, haptics, streak UI, and mascots sit behind one Settings toggle (default on, auto-off under reduced motion), so calm users and screen reader users get a clean app.
- **Dependencies:** none required for phases 1 to 3. `motion` (small mini build) becomes reasonable only for swipe-card physics or drag-to-reorder shelves. Avoid heavy 3D libraries (three.js and similar): the CSS 3D transforms above are enough for a "fridge door and cards" feel.
- **Testing:** View Transitions and scroll-driven animations differ in Safari and Firefox, so keep every enhancement progressive (`@supports`, feature detection) so the unenhanced page is the same app, not a broken one.
