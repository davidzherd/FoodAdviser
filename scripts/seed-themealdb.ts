/**
 * Imports TheMealDB's ingredient list and full recipe catalogue into Neon.
 * Safe to re-run: ingredients/recipes are upserted, recipe ingredients replaced.
 *
 *   npm run db:seed
 */
import { config } from "dotenv";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as Schema from "../src/db/schema";

config({ path: ".env.local" });

type Db = PgDatabase<PgQueryResultHKT, typeof Schema>;

const API = "https://www.themealdb.com/api/json/v1/1";

type MealDbIngredient = { idIngredient: string; strIngredient: string; strThumb?: string | null };
type MealDbMeal = Record<string, string | null> & {
  idMeal: string;
  strMeal: string;
  strCategory: string | null;
  strArea: string | null;
  strInstructions: string | null;
  strMealThumb: string | null;
  strYoutube: string | null;
  strSource: string | null;
};

async function getJson<T>(url: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url);
    if (res.ok) return (await res.json()) as T;
    if (attempt >= 3) throw new Error(`${res.status} ${res.statusText} for ${url}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

/** Split TheMealDB's free-text instructions into clean steps. */
export function toSteps(text: string | null): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n+/)
    .map((line) =>
      line
        .replace(/^\s*(step\s*\d+[:.)-]?|\d+[.)]|[-•▢])\s*/i, "")
        .trim(),
    )
    .filter((line) => line.length > 2 && !/^step\s*\d*$/i.test(line));
}

/** Import everything into the given database. */
export async function seed(db: Db, log: (msg: string) => void = console.log) {
  const { ingredients, recipes, recipeIngredients } = await import("../src/db/schema");
  const { ingredientKey, prettyName, categorize, isStaple, ingredientThumb } = await import(
    "../src/lib/ingredient-utils"
  );
  const { sql, inArray, isNull } = await import("drizzle-orm");

  // 1. Ingredients ---------------------------------------------------------
  log("Fetching ingredient list…");
  const { meals: rawIngredients } = await getJson<{ meals: MealDbIngredient[] }>(
    `${API}/list.php?i=list`,
  );

  const byKey = new Map<string, typeof ingredients.$inferInsert>();
  const addIngredient = (rawName: string, thumb?: string | null) => {
    const name = prettyName(rawName);
    const key = ingredientKey(name);
    if (!key) return;
    const existing = byKey.get(key);
    // Several names can share a key ("Garlic", "Garlic Clove"): keep the plainest one.
    if (existing) {
      if (name.length < existing.name.length) {
        existing.name = name;
        if (thumb) existing.imageUrl = thumb;
      }
      return;
    }
    byKey.set(key, {
      name,
      key,
      category: categorize(key),
      isStaple: isStaple(key),
      imageUrl: thumb || ingredientThumb(name),
    });
  };
  for (const i of rawIngredients) addIngredient(i.strIngredient, i.strThumb);

  // 2. Recipes --------------------------------------------------------------
  log("Fetching recipes a–z…");
  const meals: MealDbMeal[] = [];
  for (const letter of "abcdefghijklmnopqrstuvwxyz") {
    const { meals: page } = await getJson<{ meals: MealDbMeal[] | null }>(
      `${API}/search.php?f=${letter}`,
    );
    if (page) meals.push(...page);
  }
  log(`${meals.length} recipes found.`);

  const parsed = meals.map((m) => {
    const items: { key: string; measure: string | null }[] = [];
    const seen = new Set<string>();
    for (let n = 1; n <= 20; n++) {
      const raw = m[`strIngredient${n}`]?.trim();
      if (!raw) continue;
      addIngredient(raw);
      const key = ingredientKey(raw);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      items.push({ key, measure: m[`strMeasure${n}`]?.trim() || null });
    }
    return { meal: m, items };
  });

  log(`Upserting ${byKey.size} ingredients…`);
  const ingredientRows = [...byKey.values()];
  for (const chunk of chunks(ingredientRows, 500)) {
    await db
      .insert(ingredients)
      .values(chunk)
      .onConflictDoUpdate({
        target: ingredients.key,
        targetWhere: sql`${ingredients.ownerId} is null`,
        set: {
          name: sql`excluded.name`,
          category: sql`excluded.category`,
          isStaple: sql`excluded.is_staple`,
          imageUrl: sql`coalesce(${ingredients.imageUrl}, excluded.image_url)`,
        },
      });
  }
  const idRows = await db
    .select({ id: ingredients.id, key: ingredients.key })
    .from(ingredients)
    .where(isNull(ingredients.ownerId));
  const idByKey = new Map(idRows.map((r) => [r.key, r.id]));

  log("Upserting recipes…");
  const recipeIdByExternal = new Map<string, string>();
  for (const chunk of chunks(parsed, 100)) {
    const rows = await db
      .insert(recipes)
      .values(
        chunk.map(({ meal }) => ({
          source: "themealdb" as const,
          externalId: meal.idMeal,
          title: meal.strMeal.trim(),
          category: meal.strCategory,
          cuisine: meal.strArea && meal.strArea !== "Unknown" ? meal.strArea : null,
          imageUrl: meal.strMealThumb,
          videoUrl: meal.strYoutube || null,
          sourceUrl: meal.strSource || null,
          steps: toSteps(meal.strInstructions),
        })),
      )
      .onConflictDoUpdate({
        target: [recipes.source, recipes.externalId],
        set: {
          title: sql`excluded.title`,
          category: sql`excluded.category`,
          cuisine: sql`excluded.cuisine`,
          imageUrl: sql`excluded.image_url`,
          videoUrl: sql`excluded.video_url`,
          sourceUrl: sql`excluded.source_url`,
          steps: sql`excluded.steps`,
          updatedAt: sql`now()`,
        },
      })
      .returning({ id: recipes.id, externalId: recipes.externalId });
    for (const r of rows) recipeIdByExternal.set(r.externalId!, r.id);
  }

  log("Linking recipe ingredients…");
  const links = parsed.flatMap(({ meal, items }) => {
    const recipeId = recipeIdByExternal.get(meal.idMeal)!;
    return items.map((item, position) => ({
      recipeId,
      ingredientId: idByKey.get(item.key)!,
      measure: item.measure,
      position,
    }));
  });
  for (const ids of chunks([...recipeIdByExternal.values()], 200)) {
    await db.delete(recipeIngredients).where(inArray(recipeIngredients.recipeId, ids));
  }
  for (const chunk of chunks(links, 1000)) {
    await db.insert(recipeIngredients).values(chunk);
  }

  log("Adding Hebrew and Russian names…");
  const { translateCatalog } = await import("./translate-catalog");
  await translateCatalog(db, log);

  log(`Done: ${byKey.size} ingredients, ${recipeIdByExternal.size} recipes, ${links.length} links.`);
  return { ingredients: byKey.size, recipes: recipeIdByExternal.size, links: links.length };
}

function chunks<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

if (process.argv[1]?.includes("seed-themealdb")) {
  import("../src/db")
    .then(({ db }) => seed(db))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
