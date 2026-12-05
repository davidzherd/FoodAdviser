"use server";

import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { AuthError } from "next-auth";
import { refresh, revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { db } from "@/db";
import { groceryItems, ingredients, pantryItems, recipeIngredients, recipes, savedMeals, users } from "@/db/schema";
import {
  LOCALE_COOKIE,
  LOCALES,
  THEME_COOKIE,
  THEMES,
  hasLocale,
  isTheme,
  localizePath,
  safeNext,
  stripLocale,
} from "@/i18n/config";
import { getActionLocale, localHref } from "@/i18n/action";
import { destroyImage, isOwnUpload, signUpload } from "@/lib/cloudinary";
import { requireUser } from "@/lib/dal";
import { newShareToken, recipeVisibleTo } from "@/lib/recipe-access";
import { categorize, ingredientKey, isStaple, prettyName } from "@/lib/ingredient-utils";
import { pickName } from "@/lib/localized";
import { GROCERY_UNITS, type GroceryUnit } from "@/lib/grocery-units";
import { hashPassword } from "@/lib/password";
import { clearFailures, isRateLimited, recordFailure } from "@/lib/rate-limit";

const YEAR = 60 * 60 * 24 * 365;

/* ---------------------------------- auth --------------------------------- */

/** Every sign-in finishes on this route, which applies the user's saved theme and language. */
function continueUrl(next: unknown) {
  return `/api/session/continue?next=${encodeURIComponent(stripLocale(safeNext(next)))}`;
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: continueUrl(formData.get("next")) });
}

export type AuthErrorCode =
  | "invalid"
  | "tooMany"
  | "registerFailed"
  | "nameRequired"
  | "emailInvalid"
  | "passwordShort"
  | "generic";

/** Returned to the form so it can show the error and keep what the user typed. */
export type AuthFormState = { error: AuthErrorCode; name?: string; email?: string } | undefined;

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/**
 * Sign in with email + password, apply the account's saved theme and language on this
 * device, then go where the user was heading. Throws AuthError on bad credentials.
 */
async function passwordSignIn(email: string, password: string, next: unknown) {
  await signIn("credentials", { email, password, redirect: false });
  await clearFailures("signin", email);

  const [prefs] = await db
    .select({ theme: users.theme, locale: users.locale })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const jar = await cookies();
  const cookie = { path: "/", maxAge: YEAR, sameSite: "lax" as const };
  const locale = hasLocale(prefs?.locale) ? prefs.locale : await getActionLocale();
  jar.set(LOCALE_COOKIE, locale, cookie);
  if (isTheme(prefs?.theme) && prefs.theme !== "system") jar.set(THEME_COOKIE, prefs.theme, cookie);
  redirect(localizePath(stripLocale(safeNext(next)), locale));
}

export async function signInWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const email = emailSchema.safeParse(formData.get("email"));
  const password = String(formData.get("password") ?? "");
  const typed = String(formData.get("email") ?? "");
  if (!email.success) return { error: "emailInvalid", email: typed };
  if (!password) return { error: "invalid", email: typed };
  if (await isRateLimited("signin", email.data)) return { error: "tooMany", email: typed };

  // One message for "no such account", "wrong password" and "this account uses Google",
  // so the form doesn't reveal which emails are registered. The form always shows a
  // hint pointing Google users to the Google button.
  try {
    await passwordSignIn(email.data, password, formData.get("next"));
  } catch (error) {
    if (error instanceof AuthError) {
      if (error.type !== "CredentialsSignin") return { error: "generic", email: typed };
      await recordFailure("signin", email.data);
      return { error: "invalid", email: typed };
    }
    throw error;
  }
}

const registerSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(80, "nameRequired"),
  email: emailSchema,
  password: z.string().min(8, "passwordShort").max(200, "passwordShort"),
});

export async function register(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const typed = { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") };
  const parsed = registerSchema.safeParse({ ...typed, password: formData.get("password") ?? "" });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const code =
      issue?.path[0] === "email"
        ? "emailInvalid"
        : ((issue?.message as AuthErrorCode | undefined) ?? "generic");
    return { error: code, ...typed };
  }
  const { name, email, password } = parsed.data;
  if (await isRateLimited("register", email)) return { error: "tooMany", ...typed };

  // The same neutral message whether the email belongs to a password or a Google account.
  // (Fully hiding that an email is taken needs a "check your inbox" step, i.e. email sending.)
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) {
    await recordFailure("register", email);
    return { error: "registerFailed", ...typed };
  }

  // Keep the language and theme the visitor already picked on this device.
  const jar = await cookies();
  const locale = jar.get(LOCALE_COOKIE)?.value;
  const theme = jar.get(THEME_COOKIE)?.value;
  const inserted = await db
    .insert(users)
    .values({
      name,
      email,
      passwordHash: await hashPassword(password),
      locale: hasLocale(locale) ? locale : null,
      theme: isTheme(theme) ? theme : null,
    })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (inserted.length === 0) return { error: "registerFailed", ...typed };

  try {
    await passwordSignIn(email, password, formData.get("next"));
  } catch (error) {
    if (error instanceof AuthError) return { error: "generic", ...typed };
    throw error;
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: `/${await getActionLocale()}` });
}

/* -------------------------------- settings -------------------------------- */

export type NameFormState = { ok?: boolean; error?: "nameRequired" } | undefined;

export async function updateName(_prev: NameFormState, formData: FormData): Promise<NameFormState> {
  const user = await requireUser();
  const name = z.string().trim().min(1).max(80).safeParse(formData.get("name"));
  if (!name.success) return { error: "nameRequired" };
  await db.update(users).set({ name: name.data }).where(eq(users.id, user.id));
  revalidatePath("/[lang]", "layout");
  return { ok: true };
}

const imageSchema = z.object({
  publicId: z.string().min(1).max(300),
  url: z.url().max(1000),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});

/** Set (or with null, remove) the profile photo. Replaced uploads are deleted from Cloudinary. */
export async function updateAvatar(input: z.input<typeof imageSchema> | null) {
  const user = await requireUser();
  const image = input ? imageSchema.parse(input) : null;
  if (image && !isOwnUpload(user.id, image.publicId, image.url)) {
    throw new Error("Upload does not belong to this account");
  }
  const [before] = await db
    .select({ imagePublicId: users.imagePublicId })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  await db
    .update(users)
    .set({ image: image?.url ?? null, imagePublicId: image?.publicId ?? null })
    .where(eq(users.id, user.id));
  if (before?.imagePublicId && before.imagePublicId !== image?.publicId) {
    await destroyImage(before.imagePublicId).catch((err) =>
      console.error("Cloudinary delete failed", before.imagePublicId, err),
    );
  }
  revalidatePath("/[lang]", "layout");
}

const preferencesSchema = z.object({
  theme: z.enum(THEMES).optional(),
  locale: z.enum(LOCALES).optional(),
});

/** Save theme and/or language on the account and on this device. */
export async function savePreferences(input: z.input<typeof preferencesSchema>) {
  const user = await requireUser();
  const prefs = preferencesSchema.parse(input);
  const jar = await cookies();
  const cookie = { path: "/", maxAge: YEAR, sameSite: "lax" as const };

  if (prefs.theme) {
    if (prefs.theme === "system") jar.delete(THEME_COOKIE);
    else jar.set(THEME_COOKIE, prefs.theme, cookie);
  }
  if (prefs.locale) jar.set(LOCALE_COOKIE, prefs.locale, cookie);

  await db
    .update(users)
    .set({
      ...(prefs.theme ? { theme: prefs.theme } : {}),
      ...(prefs.locale ? { locale: prefs.locale } : {}),
    })
    .where(eq(users.id, user.id));
}

/* --------------------------------- fridge -------------------------------- */

/** Shared catalogue items, plus this user's own. */
function visibleIngredient(userId: string) {
  return or(isNull(ingredients.ownerId), eq(ingredients.ownerId, userId));
}

/** Shared items whose Hebrew or Russian name is one of these, by lower-cased name. */
async function findTranslated(names: string[]): Promise<Map<string, number>> {
  const lowered = [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))];
  if (!lowered.length) return new Map();
  const rows = await db
    .select({ id: ingredients.id, nameHe: ingredients.nameHe, nameRu: ingredients.nameRu })
    .from(ingredients)
    .where(
      and(
        isNull(ingredients.ownerId),
        or(
          inArray(sql`lower(${ingredients.nameHe})`, lowered),
          inArray(sql`lower(${ingredients.nameRu})`, lowered),
        ),
      ),
    );
  const result = new Map<string, number>();
  for (const r of rows) {
    for (const n of [r.nameHe, r.nameRu]) if (n) result.set(n.toLowerCase(), r.id);
  }
  return result;
}

/**
 * Map ingredient keys to ids the user can see. Keys that don't exist yet become
 * the user's own (private) items.
 */
async function resolveIngredients(userId: string, items: { key: string; name: string }[]) {
  const keys = items.map((i) => i.key);
  const find = () =>
    db
      .select({ id: ingredients.id, key: ingredients.key, ownerId: ingredients.ownerId })
      .from(ingredients)
      .where(and(inArray(ingredients.key, keys), visibleIngredient(userId)));

  const idByKey = new Map<string, number>();
  // A shared item wins over the user's own one with the same name.
  const remember = (rows: Awaited<ReturnType<typeof find>>) => {
    for (const r of rows) if (!idByKey.has(r.key) || r.ownerId === null) idByKey.set(r.key, r.id);
  };
  remember(await find());

  // "בצל" or "Лук" typed in the user's language: the shared "Onion".
  const unknown = items.filter((i) => !idByKey.has(i.key));
  if (unknown.length) {
    const byName = await findTranslated(unknown.map((i) => i.name));
    for (const i of unknown) {
      const id = byName.get(i.name.toLowerCase());
      if (id) idByKey.set(i.key, id);
    }
  }

  const missing = items.filter((i) => !idByKey.has(i.key));
  if (missing.length) {
    await db
      .insert(ingredients)
      .values(
        missing.map(({ key, name }) => ({
          key,
          name,
          category: categorize(key),
          isStaple: isStaple(key),
          ownerId: userId,
        })),
      )
      .onConflictDoNothing();
    remember(await find());
  }
  return idByKey;
}

export type FridgeItemErrorCode = "name" | "photo" | "generic";
export type NewFridgeItem = {
  id: number;
  name: string;
  category: string;
  imageUrl: string | null;
  isStaple: boolean;
  isMine: boolean;
};

const fridgeItemSchema = z.object({
  name: z.string().trim().min(1).max(60),
  image: imageSchema.nullable(),
});

/**
 * Add something that isn't in the ingredient list (with an optional photo) and put it
 * in the user's fridge. If it already exists, that item goes in the fridge instead.
 */
export async function createFridgeItem(
  input: z.input<typeof fridgeItemSchema>,
): Promise<{ item: NewFridgeItem; existed: boolean } | { error: FridgeItemErrorCode }> {
  const user = await requireUser();
  const parsed = fridgeItemSchema.safeParse(input);
  if (!parsed.success) return { error: "name" };
  const { name, image } = parsed.data;
  if (image && !isOwnUpload(user.id, image.publicId, image.url)) return { error: "photo" };
  const key = ingredientKey(name);
  if (!key) return { error: "name" };

  const columns = {
    id: ingredients.id,
    name: ingredients.name,
    nameHe: ingredients.nameHe,
    nameRu: ingredients.nameRu,
    category: ingredients.category,
    imageUrl: ingredients.imageUrl,
    isStaple: ingredients.isStaple,
    ownerId: ingredients.ownerId,
  };
  let [row] = await db
    .select(columns)
    .from(ingredients)
    .where(and(eq(ingredients.key, key), visibleIngredient(user.id)))
    .orderBy(sql`${ingredients.ownerId} nulls first`)
    .limit(1);
  if (!row) {
    // Typed in Hebrew or Russian: the shared item with that name.
    const id = (await findTranslated([name])).get(name.trim().toLowerCase());
    if (id) {
      [row] = await db.select(columns).from(ingredients).where(eq(ingredients.id, id)).limit(1);
    }
  }
  const existed = !!row;

  if (!row) {
    [row] = await db
      .insert(ingredients)
      .values({
        key,
        name: prettyName(name),
        category: categorize(key),
        isStaple: isStaple(key),
        ownerId: user.id,
        imageUrl: image?.url ?? null,
        imagePublicId: image?.publicId ?? null,
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row) return { error: "generic" };
  } else if (row.ownerId === user.id && image && !row.imageUrl) {
    // The user's own item had no photo yet: use this one.
    await db
      .update(ingredients)
      .set({ imageUrl: image.url, imagePublicId: image.publicId })
      .where(eq(ingredients.id, row.id));
    row = { ...row, imageUrl: image.url };
  } else if (image) {
    // The photo isn't needed after all.
    await destroyImage(image.publicId).catch(() => {});
  }

  await db.insert(pantryItems).values({ userId: user.id, ingredientId: row.id }).onConflictDoNothing();
  revalidatePath("/[lang]/(app)/ideas", "page");
  const { ownerId, nameHe, nameRu, ...item } = row;
  const shownName = pickName({ name: item.name, nameHe, nameRu }, await getActionLocale());
  return { item: { ...item, name: shownName, isMine: ownerId !== null }, existed };
}


const idsSchema = z.array(z.number().int().positive()).max(2000);

/**
 * Replace the user's fridge contents with exactly these ingredient ids. `pickedIds` are
 * the ones chosen for the next meal search (ignored unless also in the fridge).
 */
export async function setPantry(ingredientIds: number[], pickedIds: number[] = []) {
  const user = await requireUser();
  const wanted = [...new Set(idsSchema.parse(ingredientIds))];
  const picked = new Set(idsSchema.parse(pickedIds));
  // Only shared items and this user's own ones.
  const ids = wanted.length
    ? (
        await db
          .select({ id: ingredients.id })
          .from(ingredients)
          .where(and(inArray(ingredients.id, wanted), visibleIngredient(user.id)))
      ).map((r) => r.id)
    : [];

  await db.batch([
    db.delete(pantryItems).where(eq(pantryItems.userId, user.id)),
    ...(ids.length
      ? [
          db
            .insert(pantryItems)
            .values(
              ids.map((ingredientId) => ({
                userId: user.id,
                ingredientId,
                picked: picked.has(ingredientId),
              })),
            )
            .onConflictDoNothing(),
        ]
      : []),
  ]);
  revalidatePath("/[lang]/(app)/ideas", "page");
}

/** Put these items in the user's fridge, next to what's already there. */
export async function addToPantry(ingredientIds: number[]) {
  const user = await requireUser();
  const wanted = [...new Set(idsSchema.parse(ingredientIds))];
  if (!wanted.length) return;
  const ids = (
    await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(and(inArray(ingredients.id, wanted), visibleIngredient(user.id)))
  ).map((r) => r.id);
  if (ids.length) {
    await db
      .insert(pantryItems)
      .values(ids.map((ingredientId) => ({ userId: user.id, ingredientId })))
      .onConflictDoNothing();
  }
  revalidatePath("/[lang]/(app)/fridge", "page");
  revalidatePath("/[lang]/(app)/ideas", "page");
}

/* -------------------------------- groceries -------------------------------- */

function revalidateGroceries() {
  revalidatePath("/[lang]/(app)/groceries", "page");
  // The Groceries tab's badge is in the layout: rerun it on whatever page this came from.
  refresh();
}

/** Shared items and this user's own ones, from these ids. */
async function visibleIds(userId: string, ingredientIds: number[]) {
  const wanted = [...new Set(idsSchema.parse(ingredientIds))];
  if (!wanted.length) return [];
  return (
    await db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(and(inArray(ingredients.id, wanted), visibleIngredient(userId)))
  ).map((r) => r.id);
}

/** Put items on the shopping list. Ones already ticked off go back to "to buy". */
async function listGroceries(userId: string, ids: number[]) {
  if (!ids.length) return;
  await db
    .insert(groceryItems)
    .values(ids.map((ingredientId) => ({ userId, ingredientId })))
    .onConflictDoUpdate({
      target: [groceryItems.userId, groceryItems.ingredientId],
      set: { checked: false },
    });
  revalidateGroceries();
}

export async function addToGroceries(ingredientIds: number[]): Promise<number> {
  const user = await requireUser();
  const ids = await visibleIds(user.id, ingredientIds);
  await listGroceries(user.id, ids);
  return ids.length;
}

/**
 * Everything a meal needs that isn't in the fridge (kitchen basics left out) goes on
 * the shopping list. Returns how many items that was.
 */
export async function addMissingToGroceries(
  recipeId: string,
  shareToken?: string | null,
): Promise<number> {
  const user = await requireUser();
  const id = z.uuid().parse(recipeId);
  const [visible] = await db
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.id, id), recipeVisibleTo(user.id, shareToken)))
    .limit(1);
  if (!visible) throw new Error("Recipe not found");
  const missing = await db
    .select({ id: recipeIngredients.ingredientId })
    .from(recipeIngredients)
    .innerJoin(ingredients, eq(ingredients.id, recipeIngredients.ingredientId))
    .where(
      and(
        eq(recipeIngredients.recipeId, id),
        eq(ingredients.isStaple, false),
        sql`not exists (
          select 1 from ${pantryItems}
          where ${pantryItems.userId} = ${user.id}
            and ${pantryItems.ingredientId} = ${recipeIngredients.ingredientId}
        )`,
      ),
    );
  await listGroceries(
    user.id,
    missing.map((m) => m.id),
  );
  return missing.length;
}

const groceryIdSchema = z.number().int().positive();

export async function setGroceryChecked(ingredientId: number, checked: boolean) {
  const user = await requireUser();
  await db
    .update(groceryItems)
    .set({ checked: z.boolean().parse(checked) })
    .where(
      and(
        eq(groceryItems.userId, user.id),
        eq(groceryItems.ingredientId, groceryIdSchema.parse(ingredientId)),
      ),
    );
  revalidateGroceries();
}

const amountSchema = z.object({
  quantity: z.number().positive().max(100000).nullable(),
  unit: z.enum(GROCERY_UNITS),
});

/** How much of an item to buy: 100 g, 4 whole items, … `quantity` null clears it. */
export async function setGroceryAmount(
  ingredientId: number,
  quantity: number | null,
  unit: GroceryUnit,
) {
  const user = await requireUser();
  const amount = amountSchema.parse({ quantity, unit });
  await db
    .update(groceryItems)
    .set(amount)
    .where(
      and(
        eq(groceryItems.userId, user.id),
        eq(groceryItems.ingredientId, groceryIdSchema.parse(ingredientId)),
      ),
    );
  revalidatePath("/[lang]/(app)/groceries", "page");
}

export async function removeGrocery(ingredientId: number) {
  const user = await requireUser();
  await db
    .delete(groceryItems)
    .where(
      and(
        eq(groceryItems.userId, user.id),
        eq(groceryItems.ingredientId, groceryIdSchema.parse(ingredientId)),
      ),
    );
  revalidateGroceries();
}

/** Empties the whole shopping list. */
export async function clearGroceries() {
  const user = await requireUser();
  await db.delete(groceryItems).where(eq(groceryItems.userId, user.id));
  revalidateGroceries();
}

/**
 * Ticked-off items: put them in the fridge (when `toFridge`) and take them off the list.
 */
export async function finishCheckedGroceries(toFridge: boolean) {
  const user = await requireUser();
  const mine = and(eq(groceryItems.userId, user.id), eq(groceryItems.checked, true));
  const done = await db.select({ id: groceryItems.ingredientId }).from(groceryItems).where(mine);
  if (!done.length) return;
  const clear = db.delete(groceryItems).where(mine);
  if (toFridge) {
    await db.batch([
      db
        .insert(pantryItems)
        .values(done.map((d) => ({ userId: user.id, ingredientId: d.id })))
        .onConflictDoNothing(),
      clear,
    ]);
  } else {
    await clear;
  }
  revalidateGroceries();
  if (toFridge) {
    revalidatePath("/[lang]/(app)/fridge", "page");
    revalidatePath("/[lang]/(app)/ideas", "page");
  }
}

/* ------------------------------ saved meals ------------------------------ */

/** `shareToken` comes from a share link: it lets the user save someone's private recipe. */
export async function toggleSavedMeal(recipeId: string, save: boolean, shareToken?: string | null) {
  const user = await requireUser();
  const id = z.uuid().parse(recipeId);

  if (save) {
    // Only recipes the user can see may be saved.
    const [visible] = await db
      .select({ ownerId: recipes.ownerId })
      .from(recipes)
      .where(and(eq(recipes.id, id), recipeVisibleTo(user.id, shareToken)))
      .limit(1);
    if (!visible) throw new Error("Recipe not found");
    const fromSomeoneElse = visible.ownerId !== null && visible.ownerId !== user.id;
    await db
      .insert(savedMeals)
      .values({ userId: user.id, recipeId: id, origin: fromSomeoneElse ? "shared" : "manual" })
      .onConflictDoNothing();
  } else {
    await db
      .delete(savedMeals)
      .where(and(eq(savedMeals.userId, user.id), eq(savedMeals.recipeId, id)));
  }
  revalidatePath("/[lang]/(app)/cookbook", "page");
  revalidatePath("/[lang]/(app)/meals", "page");
  revalidatePath("/[lang]/(app)/ideas", "page");
  refresh();
}

/* --------------------------------- uploads -------------------------------- */

export async function getUploadSignature() {
  const user = await requireUser();
  return signUpload(user.id);
}

/* ---------------------------- user's own recipes ---------------------------- */

export type RecipeErrorCode = "title" | "ingredients" | "steps" | "photo" | "generic";

const recipeSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  category: z.string().trim().max(40).optional(),
  cuisine: z.string().trim().max(40).optional(),
  servings: z.coerce.number().int().min(1).max(50).optional(),
  ingredients: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        measure: z.string().trim().max(60).optional(),
      }),
    )
    .min(1)
    .max(40),
  steps: z.array(z.string().trim().min(1).max(1000)).min(1).max(40),
  image: imageSchema.nullable(),
  isPublic: z.boolean().default(false),
});

export type RecipeFormState = { error?: RecipeErrorCode } | undefined;

type ParsedRecipe = z.output<typeof recipeSchema>;
type RecipeRows = {
  data: ParsedRecipe;
  rows: { ingredientId: number; measure: string | null; position: number }[];
};

/** Validate the form and turn ingredient names into ingredient ids, adding new ones. */
async function prepareRecipe(
  userId: string,
  input: z.input<typeof recipeSchema>,
  keepImageId?: string | null,
): Promise<RecipeRows | { error: RecipeErrorCode }> {
  const parsed = recipeSchema.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    const known: RecipeErrorCode[] = ["title", "ingredients", "steps"];
    return { error: known.includes(field as RecipeErrorCode) ? (field as RecipeErrorCode) : "generic" };
  }
  const data = parsed.data;
  // A photo kept from before was checked when it was added.
  const image = data.image;
  if (image && image.publicId !== keepImageId && !isOwnUpload(userId, image.publicId, image.url)) {
    return { error: "photo" };
  }

  const wanted = new Map<string, { name: string; measure?: string }>();
  for (const item of data.ingredients) {
    const key = ingredientKey(item.name);
    if (key && !wanted.has(key)) wanted.set(key, { name: prettyName(item.name), measure: item.measure });
  }
  const keys = [...wanted.keys()];
  if (keys.length === 0) return { error: "ingredients" };
  const idByKey = await resolveIngredients(
    userId,
    keys.map((key) => ({ key, name: wanted.get(key)!.name })),
  );
  return {
    data,
    rows: keys.map((key, position) => ({
      ingredientId: idByKey.get(key)!,
      measure: wanted.get(key)!.measure || null,
      position,
    })),
  };
}

function recipeFields(data: ParsedRecipe) {
  return {
    title: data.title,
    description: data.description || null,
    category: data.category || null,
    cuisine: data.cuisine || null,
    servings: data.servings ?? null,
    steps: data.steps,
    isPublic: data.isPublic,
    imageUrl: data.image?.url ?? null,
    imagePublicId: data.image?.publicId || null,
  };
}

function revalidateRecipeLists() {
  revalidatePath("/[lang]/(app)/cookbook", "page");
  revalidatePath("/[lang]/(app)/meals", "page");
  revalidatePath("/[lang]/(app)/ideas", "page");
}

export async function createRecipe(
  input: z.input<typeof recipeSchema>,
): Promise<RecipeFormState> {
  const user = await requireUser();
  const prepared = await prepareRecipe(user.id, input);
  if ("error" in prepared) return prepared;
  const { data, rows } = prepared;

  const recipeId = crypto.randomUUID();
  await db.batch([
    db.insert(recipes).values({
      id: recipeId,
      source: "user",
      ownerId: user.id,
      ...recipeFields(data),
      shareToken: newShareToken(),
    }),
    db.insert(recipeIngredients).values(rows.map((row) => ({ recipeId, ...row }))),
    db.insert(savedMeals).values({ userId: user.id, recipeId, origin: "manual" }),
  ]);

  revalidateRecipeLists();
  redirect(await localHref(`/recipes/${recipeId}`));
}

/** Save changes to one of the user's own recipes. */
export async function updateRecipe(
  recipeId: string,
  input: z.input<typeof recipeSchema>,
): Promise<RecipeFormState> {
  const user = await requireUser();
  const id = z.uuid().parse(recipeId);
  const mine = and(eq(recipes.id, id), eq(recipes.ownerId, user.id));
  const [before] = await db
    .select({ imagePublicId: recipes.imagePublicId })
    .from(recipes)
    .where(mine)
    .limit(1);
  if (!before) return { error: "generic" };

  const prepared = await prepareRecipe(user.id, input, before.imagePublicId);
  if ("error" in prepared) return prepared;
  const { data, rows } = prepared;

  await db.batch([
    db.update(recipes).set(recipeFields(data)).where(mine),
    db.delete(recipeIngredients).where(eq(recipeIngredients.recipeId, id)),
    db.insert(recipeIngredients).values(rows.map((row) => ({ recipeId: id, ...row }))),
  ]);
  if (before.imagePublicId && before.imagePublicId !== data.image?.publicId) {
    await destroyImage(before.imagePublicId).catch((err) =>
      console.error("Cloudinary delete failed", before.imagePublicId, err),
    );
  }

  revalidateRecipeLists();
  redirect(await localHref(`/recipes/${id}`));
}

/** Private (only the author and people with the link) or public (every user). */
export async function setRecipeVisibility(recipeId: string, isPublic: boolean) {
  const user = await requireUser();
  await db
    .update(recipes)
    .set({ isPublic: z.boolean().parse(isPublic) })
    .where(and(eq(recipes.id, z.uuid().parse(recipeId)), eq(recipes.ownerId, user.id)));
  revalidateRecipeLists();
  refresh();
}

/** New share link; the old one stops working. People who saved the recipe keep it. */
export async function resetShareLink(recipeId: string): Promise<string> {
  const user = await requireUser();
  const [row] = await db
    .update(recipes)
    .set({ shareToken: newShareToken() })
    .where(and(eq(recipes.id, z.uuid().parse(recipeId)), eq(recipes.ownerId, user.id)))
    .returning({ shareToken: recipes.shareToken });
  if (!row) throw new Error("Recipe not found");
  refresh();
  return row.shareToken;
}

/** Change or remove the photo on one of the user's own recipes. */
export async function updateRecipePhoto(recipeId: string, input: z.input<typeof imageSchema> | null) {
  const user = await requireUser();
  const id = z.uuid().parse(recipeId);
  const image = input ? imageSchema.parse(input) : null;
  if (image && !isOwnUpload(user.id, image.publicId, image.url)) {
    throw new Error("Upload does not belong to this account");
  }
  const where = and(eq(recipes.id, id), eq(recipes.ownerId, user.id));
  const [before] = await db
    .select({ imagePublicId: recipes.imagePublicId })
    .from(recipes)
    .where(where)
    .limit(1);
  if (!before) throw new Error("Recipe not found");

  await db
    .update(recipes)
    .set({ imageUrl: image?.url ?? null, imagePublicId: image?.publicId ?? null })
    .where(where);
  if (before.imagePublicId && before.imagePublicId !== image?.publicId) {
    await destroyImage(before.imagePublicId).catch((err) =>
      console.error("Cloudinary delete failed", before.imagePublicId, err),
    );
  }
  revalidatePath("/[lang]/(app)/cookbook", "page");
  revalidatePath("/[lang]/(app)/meals", "page");
  refresh();
}

export async function deleteRecipe(recipeId: string) {
  const user = await requireUser();
  const [deleted] = await db
    .delete(recipes)
    .where(and(eq(recipes.id, z.uuid().parse(recipeId)), eq(recipes.ownerId, user.id)))
    .returning({ imagePublicId: recipes.imagePublicId });
  if (deleted?.imagePublicId) {
    await destroyImage(deleted.imagePublicId).catch(() => {});
  }
  revalidateRecipeLists();
  redirect(await localHref("/cookbook"));
}
