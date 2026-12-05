/** Units a grocery amount can be in. "pcs" ("Unit") counts whole items: 4 tomatoes. */
export const GROCERY_UNITS = ["pcs", "g", "kg", "ml", "l", "pack"] as const;
export type GroceryUnit = (typeof GROCERY_UNITS)[number];

export function isGroceryUnit(value: string): value is GroceryUnit {
  return (GROCERY_UNITS as readonly string[]).includes(value);
}
