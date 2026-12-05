import type { Dictionary } from "./dictionaries";

/**
 * Recipe categories are stored in English (TheMealDB's names, and the recipe form's
 * types). Show them in the user's language when we have a translation.
 */
export function mealCategory(t: Dictionary, category: string): string {
  return (
    (t.form.types as Record<string, string>)[category] ??
    (t.browse.categories as Record<string, string>)[category] ??
    category
  );
}
