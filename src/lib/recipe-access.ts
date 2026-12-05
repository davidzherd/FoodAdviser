import { sql, type SQL } from "drizzle-orm";
import { recipes, savedMeals } from "@/db/schema";

/** Share tokens are 32 hex characters (a UUID without dashes). */
export const SHARE_TOKEN = /^[0-9a-f]{32}$/;

export function newShareToken() {
  return crypto.randomUUID().replaceAll("-", "");
}

/**
 * Who can open a recipe: everyone for catalogue and published recipes, the author,
 * anyone who saved it, and, with `shareToken`, whoever holds the share link.
 * meal-ideas-query.ts repeats this rule in plain SQL; keep the two in step.
 */
export function recipeVisibleTo(userId: string, shareToken?: string | null): SQL {
  const viaLink =
    shareToken && SHARE_TOKEN.test(shareToken) ? sql` or ${recipes.shareToken} = ${shareToken}` : sql``;
  return sql`(${recipes.ownerId} is null or ${recipes.ownerId} = ${userId} or ${recipes.isPublic}
    or exists (
      select 1 from ${savedMeals}
      where ${savedMeals.userId} = ${userId} and ${savedMeals.recipeId} = ${recipes.id}
    )${viaLink})`;
}
