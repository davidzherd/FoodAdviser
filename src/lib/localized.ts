import { sql, type SQL } from "drizzle-orm";
import { ingredients, recipes } from "@/db/schema";
import type { Locale } from "@/i18n/config";

/*
 * Catalogue ingredients and recipes carry Hebrew and Russian names next to the original
 * one. These pick the name for the page's language, falling back to the original.
 * Users' own items and recipes have only the name they typed.
 */

export function ingredientName(locale: Locale): SQL<string> {
  if (locale === "he") return sql<string>`coalesce(${ingredients.nameHe}, ${ingredients.name})`;
  if (locale === "ru") return sql<string>`coalesce(${ingredients.nameRu}, ${ingredients.name})`;
  return sql<string>`${ingredients.name}`;
}

export function recipeTitle(locale: Locale): SQL<string> {
  if (locale === "he") return sql<string>`coalesce(${recipes.titleHe}, ${recipes.title})`;
  if (locale === "ru") return sql<string>`coalesce(${recipes.titleRu}, ${recipes.title})`;
  return sql<string>`${recipes.title}`;
}

/** Same, for raw SQL that refers to the tables by alias ("i", "r"). */
export function rawName(alias: string, column: "name" | "title", locale: Locale): SQL {
  const base = `${alias}.${column}`;
  if (locale === "en") return sql.raw(base);
  return sql.raw(`coalesce(${alias}.${column}_${locale}, ${base})`);
}

/** Pick the name for this language from a row that has all of them. */
export function pickName(
  row: { name: string; nameHe: string | null; nameRu: string | null },
  locale: Locale,
): string {
  if (locale === "he") return row.nameHe ?? row.name;
  if (locale === "ru") return row.nameRu ?? row.name;
  return row.name;
}
