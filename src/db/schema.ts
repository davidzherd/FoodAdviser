import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { AdapterAccountType } from "next-auth/adapters";

/* ------------------------------------------------------------------ */
/* Auth.js tables (users / accounts / sessions / verification tokens)  */
/* ------------------------------------------------------------------ */

export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").unique(),
  emailVerified: timestamp("email_verified", { mode: "date" }),
  image: text("image"),
  /** Cloudinary public id when the profile photo was uploaded in the app. */
  imagePublicId: text("image_public_id"),
  /** scrypt hash for email + password accounts; null for Google-only accounts. */
  passwordHash: text("password_hash"),
  /** UI preferences: "system" | "light" | "dark", and "en" | "he" | "ru". */
  theme: text("theme"),
  locale: text("locale"),
  createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
});

export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

/* ------------------------------------------------------------------ */
/* Food domain                                                          */
/* ------------------------------------------------------------------ */

/** Where a recipe came from. `ai` is reserved for the future AI planner / Gemini chat. */
export const recipeSource = pgEnum("recipe_source", ["themealdb", "user", "ai"]);

/** How a meal landed in a user's collection. `ai_planner` is reserved for the future planner. */
export const mealOrigin = pgEnum("meal_origin", ["manual", "ai_planner", "shared"]);

export const ingredients = pgTable(
  "ingredients",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    /** Translated names for catalogue items; null falls back to `name`. */
    nameHe: text("name_he"),
    nameRu: text("name_ru"),
    /** Normalised name used for matching ("Tomatoes" -> "tomato"). */
    key: text("key").notNull(),
    category: text("category").notNull().default("Other"),
    imageUrl: text("image_url"),
    /** Cloudinary public id when the picture was uploaded by a user. */
    imagePublicId: text("image_public_id"),
    /** Basics most kitchens have (salt, pepper, oil, water). Optionally not counted as missing. */
    isStaple: boolean("is_staple").notNull().default(false),
    /** null = shared catalogue item, otherwise an item only this user sees. */
    ownerId: text("owner_id").references(() => users.id, { onDelete: "cascade" }),
  },
  (t) => [
    // One shared item per key, and one private item per key for each user.
    uniqueIndex("ingredients_shared_key_unique").on(t.key).where(sql`${t.ownerId} is null`),
    uniqueIndex("ingredients_owner_key_unique").on(t.ownerId, t.key).where(sql`${t.ownerId} is not null`),
  ],
);

export const recipes = pgTable(
  "recipes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: recipeSource("source").notNull(),
    /** Id in the source system (e.g. TheMealDB idMeal). */
    externalId: text("external_id"),
    /** null = shared catalogue recipe, otherwise written by this user. */
    ownerId: text("owner_id").references(() => users.id, { onDelete: "cascade" }),
    /** A user's recipe is private unless they publish it for everyone. */
    isPublic: boolean("is_public").notNull().default(false),
    /**
     * Secret part of the share link. Anyone signed in who opens the link can see the
     * recipe and save it; saving keeps it for them. Changing the token stops old links.
     */
    shareToken: text("share_token")
      .notNull()
      .default(sql`replace(gen_random_uuid()::text, '-', '')`),
    title: text("title").notNull(),
    /** Translated titles for catalogue recipes; null falls back to `title`. */
    titleHe: text("title_he"),
    titleRu: text("title_ru"),
    description: text("description"),
    category: text("category"),
    cuisine: text("cuisine"),
    servings: integer("servings"),
    imageUrl: text("image_url"),
    /** Cloudinary public id when the cover image lives in our Cloudinary account. */
    imagePublicId: text("image_public_id"),
    videoUrl: text("video_url"),
    sourceUrl: text("source_url"),
    steps: text("steps").array().notNull().default([]),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "date" })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    unique("recipes_source_external_id_unique").on(t.source, t.externalId),
    index("recipes_owner_idx").on(t.ownerId),
    unique("recipes_share_token_unique").on(t.shareToken),
  ],
);

export const recipeIngredients = pgTable(
  "recipe_ingredients",
  {
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      // "no action" is checked at the end of the statement, so deleting a user can remove
      // their recipes and their own ingredients together. Shared ingredients in use still can't go.
      .references(() => ingredients.id, { onDelete: "no action" }),
    measure: text("measure"),
    position: integer("position").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.recipeId, t.ingredientId] }),
    index("recipe_ingredients_ingredient_idx").on(t.ingredientId),
  ],
);

/** What the user currently has in their fridge. */
export const pantryItems = pgTable(
  "pantry_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    /** Picked for the next meal search. With none picked, the whole fridge is used. */
    picked: boolean("picked").notNull().default(false),
    addedAt: timestamp("added_at", { mode: "date" }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ingredientId] })],
);

/** The user's shopping list: ingredients to buy, ticked off once in the basket. */
export const groceryItems = pgTable(
  "grocery_items",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    ingredientId: integer("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    /** Ticked off: bought, waiting to go into the fridge or be cleared. */
    checked: boolean("checked").notNull().default(false),
    /** How much to buy, e.g. 100 (with unit "g") or 4 (with unit "pcs"). Null: not set. */
    quantity: doublePrecision("quantity"),
    /** One of GROCERY_UNITS. */
    unit: text("unit").notNull().default("pcs"),
    addedAt: timestamp("added_at", { mode: "date" }).defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ingredientId] })],
);

/** A user's personal collection of meals. */
export const savedMeals = pgTable(
  "saved_meals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipeId: uuid("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    origin: mealOrigin("origin").notNull().default("manual"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { mode: "date" }).defaultNow().notNull(),
  },
  (t) => [unique("saved_meals_user_recipe_unique").on(t.userId, t.recipeId)],
);

export type Ingredient = typeof ingredients.$inferSelect;
export type Recipe = typeof recipes.$inferSelect;
