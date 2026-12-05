import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import {
  groceryItems,
  ingredients,
  pantryItems,
  recipeIngredients,
  recipes,
  savedMeals,
  users,
} from "@/db/schema";
import {
  mealIdeasQuery,
  type IdeaIngredient,
  type MealIdeaRow,
} from "./meal-ideas-query";
import { recipeVisibleTo } from "./recipe-access";
import { ingredientName, pickName, recipeTitle } from "./localized";
import type { Locale } from "@/i18n/config";
import type { GroceryUnit } from "./grocery-units";

export type CatalogIngredient = {
  id: number;
  name: string;
  category: string;
  imageUrl: string | null;
  isStaple: boolean;
  /** Added by this user; only they see it. */
  isMine: boolean;
};

const catalogColumns = {
  id: ingredients.id,
  name: ingredients.name,
  nameHe: ingredients.nameHe,
  nameRu: ingredients.nameRu,
  category: ingredients.category,
  imageUrl: ingredients.imageUrl,
  isStaple: ingredients.isStaple,
  isMine: sql<boolean>`${ingredients.ownerId} is not null`,
};

type CatalogRow = Omit<CatalogIngredient, "name"> & {
  name: string;
  nameHe: string | null;
  nameRu: string | null;
};

/** The shared ingredient list, with every translation. The same for everyone, so cached. */
async function getSharedCatalog(): Promise<CatalogRow[]> {
  "use cache";
  cacheLife("days");
  cacheTag("ingredients");
  return db
    .select(catalogColumns)
    .from(ingredients)
    .where(isNull(ingredients.ownerId))
    .orderBy(asc(ingredients.name));
}

/**
 * Everything this user can put in their fridge: their own items first, then the shared
 * list, named in the page's language and sorted by that name.
 */
export async function getIngredientCatalog(
  userId: string,
  locale: Locale,
): Promise<CatalogIngredient[]> {
  const [mine, shared] = await Promise.all([
    db
      .select(catalogColumns)
      .from(ingredients)
      .where(eq(ingredients.ownerId, userId))
      .orderBy(asc(ingredients.name)),
    getSharedCatalog(),
  ]);
  const named = (rows: CatalogRow[]) =>
    rows
      .map(({ nameHe, nameRu, ...row }) => ({
        ...row,
        name: pickName({ name: row.name, nameHe, nameRu }, locale),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, locale));
  return [...named(mine), ...named(shared)];
}

export type PantryItem = CatalogIngredient & { picked: boolean };

/** What's in the user's fridge, and which items they picked for the meal search. */
export async function getPantry(userId: string, locale: Locale): Promise<PantryItem[]> {
  const name = ingredientName(locale);
  return db
    .select({
      id: pantryItems.ingredientId,
      name,
      category: ingredients.category,
      imageUrl: ingredients.imageUrl,
      isStaple: ingredients.isStaple,
      isMine: sql<boolean>`${ingredients.ownerId} is not null`,
      picked: pantryItems.picked,
    })
    .from(pantryItems)
    .innerJoin(ingredients, eq(ingredients.id, pantryItems.ingredientId))
    .where(eq(pantryItems.userId, userId))
    .orderBy(asc(name));
}

export type GroceryItem = CatalogIngredient & {
  checked: boolean;
  quantity: number | null;
  unit: GroceryUnit;
};

/** The user's shopping list: still to buy first, then what's ticked off. */
export async function getGroceries(userId: string, locale: Locale): Promise<GroceryItem[]> {
  const name = ingredientName(locale);
  return db
    .select({
      id: groceryItems.ingredientId,
      name,
      category: ingredients.category,
      imageUrl: ingredients.imageUrl,
      isStaple: ingredients.isStaple,
      isMine: sql<boolean>`${ingredients.ownerId} is not null`,
      checked: groceryItems.checked,
      quantity: groceryItems.quantity,
      unit: sql<GroceryUnit>`${groceryItems.unit}`,
    })
    .from(groceryItems)
    .innerJoin(ingredients, eq(ingredients.id, groceryItems.ingredientId))
    .where(eq(groceryItems.userId, userId))
    .orderBy(asc(groceryItems.checked), asc(name));
}

/** How many items are still to buy, for the badge on the Groceries tab. */
export async function getGroceryCount(userId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(groceryItems)
    .where(and(eq(groceryItems.userId, userId), eq(groceryItems.checked, false)));
  return row?.n ?? 0;
}

export type { IdeaIngredient } from "./meal-ideas-query";
export type MealIdea = {
  id: string;
  title: string;
  imageUrl: string | null;
  category: string | null;
  cuisine: string | null;
  isMine: boolean;
  total: number;
  matched: number;
  missingCount: number;
  items: IdeaIngredient[];
};

/** Recipes the user can (almost) make from their fridge, best matches first. */
export async function findMealIdeas(
  userId: string,
  locale: Locale,
  {
    assumeStaples = true,
    limit = 60,
  }: { assumeStaples?: boolean; limit?: number } = {},
): Promise<MealIdea[]> {
  const result = await db.execute<MealIdeaRow>(
    mealIdeasQuery(userId, locale, assumeStaples, limit),
  );
  return result.rows.map((r) => ({
    id: r.id,
    title: r.title,
    imageUrl: r.image_url,
    category: r.category,
    cuisine: r.cuisine,
    isMine: r.is_mine,
    total: r.total,
    matched: r.matched,
    missingCount: r.missing_count,
    items: r.items,
  }));
}

/**
 * Recipe this user may see (see recipeVisibleTo), or null. `shareToken` comes from a
 * share link and lets them see someone's private recipe.
 */
export async function getRecipeForUser(
  recipeId: string,
  userId: string,
  locale: Locale,
  shareToken?: string | null,
) {
  const [row] = await db
    .select({ recipe: recipes, title: recipeTitle(locale), authorName: users.name })
    .from(recipes)
    .leftJoin(users, eq(users.id, recipes.ownerId))
    .where(and(eq(recipes.id, recipeId), recipeVisibleTo(userId, shareToken)))
    .limit(1);
  if (!row) return null;
  const { recipe: stored, title, authorName } = row;
  // The title in the page's language; editing still starts from the original.
  const recipe = { ...stored, title };

  const [items, saved] = await Promise.all([
    db
      .select({
        id: ingredients.id,
        name: ingredientName(locale),
        imageUrl: ingredients.imageUrl,
        isStaple: ingredients.isStaple,
        measure: recipeIngredients.measure,
        have: sql<boolean>`exists (
          select 1 from ${pantryItems}
          where ${pantryItems.userId} = ${userId}
            and ${pantryItems.ingredientId} = ${ingredients.id}
        )`,
      })
      .from(recipeIngredients)
      .innerJoin(
        ingredients,
        eq(ingredients.id, recipeIngredients.ingredientId),
      )
      .where(eq(recipeIngredients.recipeId, recipeId))
      .orderBy(asc(recipeIngredients.position)),
    db
      .select({ id: savedMeals.id })
      .from(savedMeals)
      .where(
        and(eq(savedMeals.userId, userId), eq(savedMeals.recipeId, recipeId)),
      )
      .limit(1),
  ]);

  return {
    recipe,
    isMine: recipe.ownerId === userId,
    /** Written by another user (null for catalogue recipes). */
    author:
      recipe.ownerId && recipe.ownerId !== userId ? { name: authorName } : null,
    items,
    isSaved: saved.length > 0,
  };
}

/** One of the user's own recipes, shaped for the edit form, or null. */
export async function getRecipeForEdit(recipeId: string, userId: string, locale: Locale) {
  const [recipe] = await db
    .select()
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.ownerId, userId)))
    .limit(1);
  if (!recipe) return null;
  const items = await db
    .select({ name: ingredientName(locale), measure: recipeIngredients.measure })
    .from(recipeIngredients)
    .innerJoin(ingredients, eq(ingredients.id, recipeIngredients.ingredientId))
    .where(eq(recipeIngredients.recipeId, recipeId))
    .orderBy(asc(recipeIngredients.position));
  return {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description ?? "",
    category: recipe.category ?? "",
    cuisine: recipe.cuisine ?? "",
    servings: recipe.servings,
    isPublic: recipe.isPublic,
    steps: recipe.steps,
    image: recipe.imageUrl
      ? {
          url: recipe.imageUrl,
          publicId: recipe.imagePublicId ?? "",
          width: null,
          height: null,
        }
      : null,
    ingredients: items.map((i) => ({ name: i.name, measure: i.measure ?? "" })),
  };
}

export type RecipeDraft = NonNullable<
  Awaited<ReturnType<typeof getRecipeForEdit>>
>;

/* --------------------------------- browsing -------------------------------- */

/** Recipes anyone can browse: the catalogue plus what users published. */
const browsable = or(isNull(recipes.ownerId), eq(recipes.isPublic, true))!;

/** Categories that have at least one browsable recipe. */
export async function getBrowseCategories(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("recipes");
  const rows = await db
    .selectDistinct({ category: recipes.category })
    .from(recipes)
    .where(and(browsable, isNotNull(recipes.category)))
    .orderBy(asc(recipes.category));
  return rows.map((r) => r.category!);
}

export type BrowseMeal = {
  id: string;
  title: string;
  imageUrl: string | null;
  category: string | null;
  cuisine: string | null;
  /** Name of the user who published it; null for catalogue recipes. */
  author: string | null;
  isMine: boolean;
  isSaved: boolean;
};

export type BrowseFilter = {
  query?: string;
  category?: string;
  /** Only recipes published by users. */
  community?: boolean;
  limit: number;
};

/**
 * Every browsable meal, not matched against the fridge. Users' recipes come first
 * (newest first), then the catalogue A–Z.
 */
export async function browseMeals(
  userId: string,
  locale: Locale,
  { query, category, community, limit }: BrowseFilter,
): Promise<{ items: BrowseMeal[]; total: number }> {
  const title = recipeTitle(locale);
  const where: SQL[] = [browsable];
  if (community) where.push(isNotNull(recipes.ownerId));
  if (category) where.push(eq(recipes.category, category));
  if (query) {
    // Match the text literally: escape LIKE's wildcards.
    const like = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(
      or(
        ilike(recipes.title, like),
        ilike(recipes.titleHe, like),
        ilike(recipes.titleRu, like),
        ilike(recipes.cuisine, like),
        ilike(recipes.category, like),
      )!,
    );
  }
  const filter = and(...where);

  const [items, [{ total }]] = await Promise.all([
    db
      .select({
        id: recipes.id,
        title,
        imageUrl: recipes.imageUrl,
        category: recipes.category,
        cuisine: recipes.cuisine,
        ownerId: recipes.ownerId,
        authorName: users.name,
        isSaved: sql<boolean>`exists (
          select 1 from ${savedMeals}
          where ${savedMeals.userId} = ${userId} and ${savedMeals.recipeId} = ${recipes.id}
        )`,
      })
      .from(recipes)
      .leftJoin(users, eq(users.id, recipes.ownerId))
      .where(filter)
      .orderBy(
        sql`${recipes.ownerId} is null`,
        sql`case when ${recipes.ownerId} is not null then ${recipes.createdAt} end desc`,
        asc(title),
      )
      .limit(limit),
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(recipes)
      .where(filter),
  ]);

  return {
    total,
    items: items.map(({ ownerId, authorName, ...meal }) => ({
      ...meal,
      author: ownerId ? (authorName ?? "") : null,
      isMine: ownerId === userId,
    })),
  };
}

export async function getSavedMeals(userId: string, locale: Locale) {
  return db
    .select({
      savedId: savedMeals.id,
      savedAt: savedMeals.createdAt,
      origin: savedMeals.origin,
      recipeId: recipes.id,
      title: recipeTitle(locale),
      category: recipes.category,
      cuisine: recipes.cuisine,
      isMine: sql<boolean>`${recipes.ownerId} is not distinct from ${userId}`,
      imageUrl: recipes.imageUrl,
    })
    .from(savedMeals)
    .innerJoin(recipes, eq(recipes.id, savedMeals.recipeId))
    .where(eq(savedMeals.userId, userId))
    .orderBy(desc(savedMeals.createdAt));
}
