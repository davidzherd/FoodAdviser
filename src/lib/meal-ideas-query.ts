import { sql } from "drizzle-orm";
import type { Locale } from "@/i18n/config";
import { rawName } from "./localized";
import { ingredients, pantryItems, recipeIngredients, recipes, savedMeals } from "@/db/schema";

export type IdeaIngredient = { name: string; have: boolean; staple: boolean };

export type MealIdeaRow = {
  id: string;
  title: string;
  image_url: string | null;
  category: string | null;
  cuisine: string | null;
  is_mine: boolean;
  total: number;
  matched: number;
  missing_count: number;
  items: IdeaIngredient[];
};

/**
 * Recipes visible to the user (see recipeVisibleTo in recipe-access.ts) that use at least one
 * fridge ingredient. When the user picked some fridge items, only recipes that use every
 * picked item count; "have" and "missing" still look at the whole fridge. Ranked by fewest
 * missing ingredients, then most fridge ingredients used. Staples (salt, pepper, oil,
 * water) can be treated as owned.
 */
export function mealIdeasQuery(
  userId: string,
  locale: Locale,
  assumeStaples: boolean,
  limit: number,
) {
  return sql`
    with pantry as (
      select ingredient_id, picked from ${pantryItems} where user_id = ${userId}
    ),
    picks as (
      select count(*)::int as n from pantry where picked
    ),
    scored as (
      select
        r.id, ${rawName("r", "title", locale)} as title, r.image_url, r.category, r.cuisine,
        (r.owner_id is not distinct from ${userId}) as is_mine,
        count(*)::int as total,
        count(p.ingredient_id)::int as matched,
        count(*) filter (where p.picked)::int as picked_used,
        count(*) filter (
          where p.ingredient_id is null and not (i.is_staple and ${assumeStaples}::boolean)
        )::int as missing_count,
        json_agg(
          json_build_object(
            'name', ${rawName("i", "name", locale)},
            'have', p.ingredient_id is not null,
            'staple', i.is_staple
          ) order by ri.position
        ) as items
      from ${recipes} r
      join ${recipeIngredients} ri on ri.recipe_id = r.id
      join ${ingredients} i on i.id = ri.ingredient_id
      left join pantry p on p.ingredient_id = ri.ingredient_id
      where r.owner_id is null or r.owner_id = ${userId} or r.is_public
        or exists (select 1 from ${savedMeals} s where s.user_id = ${userId} and s.recipe_id = r.id)
      group by r.id
    )
    select scored.* from scored, picks
    where matched > 0 and picked_used = picks.n
    order by missing_count asc, matched desc, title asc
    limit ${limit}
  `;
}
