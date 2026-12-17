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

// Local bookkeeping only (Supabase keeps its own list): which migration files this database has run.
const LEDGER = "create schema if not exists local_dev; create table if not exists local_dev.migrations (file text primary key)";

// Databases made before the ledger existed ran exactly these.
const BEFORE_LEDGER = ["20261216000100_spct.sql", "20261217000100_mail_capture.sql"];

export const migrationsDir = join(process.cwd(), "supabase", "migrations");

/**
 * A Postgres with the checked-in migrations applied, in order, exactly as Supabase would run them.
 * In memory unless `dataDir` is given; an existing data directory is reused and gets only the files it hasn't run.
 */
export async function openPglite(dataDir?: string): Promise<{ pg: PGlite; db: PgliteDb }> {
  const pg = await PGlite.create(dataDir);
  const [{ ready, ledger }] = (await pg.query<{ ready: boolean; ledger: boolean }>(
    `select exists(select 1 from pg_namespace where nspname = 'spct_private') as ready,
            exists(select 1 from pg_namespace where nspname = 'local_dev') as ledger`,
  )).rows;
  if (!ready) await pg.exec(SUPABASE_STANDIN);
  await pg.exec(LEDGER);
  if (ready && !ledger) {
    for (const file of BEFORE_LEDGER) await pg.query("insert into local_dev.migrations (file) values ($1)", [file]);
  }
  const done = new Set((await pg.query<{ file: string }>("select file from local_dev.migrations")).rows.map((r) => r.file));
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    await pg.exec(readFileSync(join(migrationsDir, file), "utf8"));
    await pg.query("insert into local_dev.migrations (file) values ($1)", [file]);
  }
  return { pg, db: new PgliteDb(pg) };
}
