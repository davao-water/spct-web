import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PgliteDb } from "./adapters.ts";

// What a Supabase project already has and the migration expects: the API roles and auth.users.
const SUPABASE_STANDIN = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
`;

export const migrationsDir = join(process.cwd(), "supabase", "migrations");

/**
 * A Postgres with the checked-in migrations applied, in order, exactly as Supabase would run them.
 * In memory unless `dataDir` is given; an existing data directory is reused as it is.
 */
export async function openPglite(dataDir?: string): Promise<{ pg: PGlite; db: PgliteDb }> {
  const pg = await PGlite.create(dataDir);
  const [{ ready }] = (await pg.query<{ ready: boolean }>(
    "select exists(select 1 from pg_namespace where nspname = 'spct_private') as ready",
  )).rows;
  if (!ready) {
    await pg.exec(SUPABASE_STANDIN);
    for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
      await pg.exec(readFileSync(join(migrationsDir, file), "utf8"));
    }
  }
  return { pg, db: new PgliteDb(pg) };
}
