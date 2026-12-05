# FoodAdviser

Pick what's in your fridge → see the meals you can cook, what's missing, and the recipe.

Mobile-first Next.js 16 app · Neon Postgres (Drizzle ORM) · Auth.js (Google or email + password) · Cloudinary photos · English, Hebrew (right-to-left) and Russian · light and dark themes.

## Setup

1. **Install:** `npm install`
2. **Env:** copy `.env.example` to `.env.local` and fill it in:
   - **Neon:** create a project, then copy the *pooled* connection string → `DATABASE_URL`
   - **Auth:** `npx auth secret` → `AUTH_SECRET`. In Google Cloud Console create an OAuth client (Web), add the redirect URI `http://localhost:3000/api/auth/callback/google` (plus your production URL later) → `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`
   - **Cloudinary:** cloud name, API key and secret from the dashboard
3. **Create tables:** `npm run db:migrate`
4. **Import recipes:** `npm run db:seed` imports TheMealDB's ingredients (~900) and recipes (~790) into your own tables. It's safe to run again.
5. **Run:** `npm run dev` → http://localhost:3000

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` / `lint` | TypeScript / ESLint |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations to Neon |
| `npm run db:seed` | Import / refresh TheMealDB data |
| `npm run db:studio` | Browse the database |

## How it works

- **Data model** (`src/db/schema.ts`)
  - `users`, `accounts`, `sessions`, `verification_tokens`: Auth.js. `users` also holds `password_hash` (scrypt, email accounts only), the uploaded profile photo (`image_public_id`) and UI preferences (`theme`, `locale`)
  - `ingredients`: one row per normalised ingredient (`key`), with category, thumbnail and an `is_staple` flag for salt, pepper, oil and water
  - `recipes`: TheMealDB recipes (`owner_id` null, visible to everyone) plus each user's own recipes (`owner_id` set). A user's recipe is private unless `is_public` is true; `share_token` is the secret part of its share link. `source` is `themealdb | user | ai`
  - `recipe_ingredients`: recipe ↔ ingredient, with measure and order
  - `pantry_items`: what each user has in their fridge
  - `saved_meals`: each user's meal collection. `origin` is `manual | ai_planner`
- **Who sees a recipe** (`src/lib/recipe-access.ts`): catalogue recipes and published ones are visible to everyone; a private one only to its author, to people who saved it, and to whoever opens its share link (`/recipes/<id>?share=<token>`). Opening the link asks the visitor to sign in or register, then brings them back to the recipe so they can save it; saving keeps it for them. The author can edit the recipe, switch it between private and public, and make a new link from the recipe page (the old link stops working; people who saved it keep it).
- **Pages:** *Fridge* (tick what you have; under "In my fridge" each item has a trash button and a selection circle for picking it to cook with) → *What you can make* (`/ideas`, reached from the fridge's "Find meals" button, not the nav). *Meals* (`/meals`) lists every catalogue and published recipe without looking at the fridge, with search and category filters in the URL. *Cookbook* (`/cookbook`) holds saved meals and the user's own recipes. A bookmark on each Meals card and on the recipe page saves to the cookbook.
- **Matching** (`src/lib/meal-ideas-query.ts`): one SQL query scores every visible recipe against the user's fridge. If the user picked fridge items (`pantry_items.picked`), only recipes that use every picked item are shown; the rest of the fridge still counts as owned. It ranks by fewest missing ingredients, then by most fridge ingredients used. Kitchen basics can be counted as in stock.
- **Ingredient names** (`src/lib/ingredient-utils.ts`): variants are normalised so they match ("Garlic Cloves" → garlic, "Egg Plants" → aubergine, "Extra Virgin Olive Oil" → olive oil).
- **Sign-in** (`src/auth.ts`): Google, or email + password (`/register`, `/signin`). Sessions are signed cookies (JWT) carrying only the user id; profile data is read fresh from the database. An email registered one way can't sign in the other way. After every sign-in the account's saved theme and language are applied on that device.
- **Languages** (`src/i18n/`): every page lives under `/en`, `/he` or `/ru`. `src/proxy.ts` adds the prefix (saved choice, then the browser's language). UI strings are in `src/i18n/dictionaries/`; Server Components use `getDictionary()`, Client Components `useI18n()`, and links go through `src/components/link.tsx`. Hebrew turns the layout right-to-left. Recipe and ingredient names from TheMealDB stay in English.
- **Themes:** colours are CSS variables with a light and a dark value (`src/app/globals.css`). Automatic follows the device; Settings can pin light or dark (a `theme` cookie, applied before first paint by a small script in the root layout).
- **Drawers** (`src/components/drawer.tsx`): every picker opens as an iOS-style bottom sheet (swipe down, Escape, or tap outside to close). Built on it: `SelectField`, `PhotoDrawer` and `ConfirmDrawer` (`pickers.tsx`) and `IngredientPicker`.
- **Privacy:** every query and server action scopes data to the signed-in user (`src/lib/dal.ts`, `src/app/actions.ts`). `src/proxy.ts` only does a fast redirect for logged-out visitors.
- **Photos:** a photo can be added to a user's own recipe (when creating it, or later from the recipe page) and as a profile photo in Settings. The browser shrinks the photo, then uploads it straight to Cloudinary with a server-signed request through this project's upload preset (`CLOUDINARY_UPLOAD_PRESET`, which also sets the folder). The server picks each photo's id, and the id contains the user's id (`users/<userId>/<uuid>`). The server checks that id before saving it, and deletes the old image from Cloudinary when a photo is replaced or removed. Images are served through Cloudinary's resizing (`src/components/smart-image.tsx`).

## Roadmap hooks

- **AI meal planner:** write generated recipes with `source: "ai"` and save them to users with `saved_meals.origin = "ai_planner"`. The Cookbook page already shows a "Planner" badge for these.
- **Gemini chat ("create a meal from scratch"):** reuse `prepareRecipe` (validation and ingredient resolution) in `src/app/actions.ts` to store what the conversation produces.

TheMealDB's free API key is for development and education. For a public release, get a supporter key: https://www.themealdb.com/api.php
