/**
 * Writes the Hebrew and Russian names in scripts/translations/ onto the shared catalogue:
 * ingredients (by name) and TheMealDB recipes (by title). Users' own items and recipes
 * are left alone. Safe to re-run; the seed script runs it at the end.
 *
 *   npm run db:translate
 *
 * Each file maps the original name to [Hebrew, Russian]. To translate new catalogue
 * entries, add them to any file in the folder (or a new one) and run this again.
 */
import { config } from "dotenv";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as Schema from "../src/db/schema";

config({ path: ".env.local" });

type Db = PgDatabase<PgQueryResultHKT, typeof Schema>;
type Names = Record<string, [he: string, ru: string]>;

const DIR = join(process.cwd(), "scripts", "translations");

function load(kind: "ingredients" | "recipes"): Names {
  const dir = join(DIR, kind);
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  return Object.assign({}, ...files.map((f) => JSON.parse(readFileSync(join(dir, f), "utf8"))));
}

export async function translateCatalog(db: Db, log: (msg: string) => void = console.log) {
  const { sql } = await import("drizzle-orm");

  const apply = async (
    kind: "ingredients" | "recipes",
    table: string,
    nameCol: string,
    prefix: string,
  ) => {
    const entries = Object.entries(load(kind));
    let updated = 0;
    // One statement per chunk: update ... from (values ...) matching the original name.
    for (let i = 0; i < entries.length; i += 200) {
      const chunk = entries.slice(i, i + 200);
      const values = sql.join(
        chunk.map(([name, [he, ru]]) => sql`(${name}, ${he}, ${ru})`),
        sql`, `,
      );
      const result = await db.execute(sql`
        update ${sql.raw(table)} t
        set ${sql.raw(`${prefix}_he`)} = v.he, ${sql.raw(`${prefix}_ru`)} = v.ru
        from (values ${values}) as v(name, he, ru)
        where t.${sql.raw(nameCol)} = v.name and t.owner_id is null
      `);
      updated += (result as { rowCount?: number }).rowCount ?? 0;
    }
    log(`${kind}: ${entries.length} translations, ${updated} rows updated.`);
  };

  await apply("ingredients", "ingredients", "name", "name");
  await apply("recipes", "recipes", "title", "title");
}

if (process.argv[1]?.includes("translate-catalog")) {
  import("../src/db")
    .then(({ db }) => translateCatalog(db))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
