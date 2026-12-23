// One-time setup of a NEW cloud Supabase project's database for SPCT v2. Run with Node 24:
//
//   node --env-file=.env.development.local scripts/spct-setup.ts check     # read-only: what is there
//   node --env-file=.env.development.local scripts/spct-setup.ts apply     # migrations, then the API login
//
// Needs SPCT_OWNER_URL (the project's `postgres` connection string, session mode, port 5432) and
// SPCT_API_DB_PASSWORD (from `node scripts/spct-keys.ts`). Applies every file in supabase/migrations
// in name order, each once, recording it in supabase_migrations.schema_migrations as the Supabase CLI
// does, then creates the `spct_api` login (the password is sent as a parameter-quoted literal, never
// written to a file). Never point it at production without the committee's approval.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postgres from "postgres";

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

const command = process.argv[2];
if (command !== "check" && command !== "apply") {
  console.error("Usage: node --env-file=.env.development.local scripts/spct-setup.ts check|apply");
  process.exit(2);
}

const dir = join(process.cwd(), "supabase", "migrations");
const files = readdirSync(dir).filter((f) => /^\d{14}_.+\.sql$/.test(f)).sort();
const version = (file: string) => file.slice(0, 14);

const sql = postgres(need("SPCT_OWNER_URL"), { max: 1, prepare: false, onnotice: () => {} });

async function state() {
  const [row] = await sql<{ auth: boolean; spct: boolean; tracked: boolean; login: boolean }[]>`
    select to_regclass('auth.users') is not null as auth,
           to_regnamespace('spct_private') is not null as spct,
           to_regclass('supabase_migrations.schema_migrations') is not null as tracked,
           exists(select 1 from pg_roles where rolname = 'spct_api') as login`;
  const applied = row.tracked
    ? (await sql<{ version: string }[]>`select version from supabase_migrations.schema_migrations`).map((r) => r.version)
    : [];
  return { ...row, applied: new Set(applied) };
}

async function check() {
  const s = await state();
  const [{ server }] = await sql<{ server: string }[]>`select current_setting('server_version') as server`;
  console.log(`Postgres ${server}; Supabase auth schema: ${s.auth ? "yes" : "NO"}`);
  for (const f of files) console.log(`  ${s.applied.has(version(f)) ? "applied" : "pending"}  ${f}`);
  console.log(`spct_api login: ${s.login ? "present" : "not created"}`);
  if (s.spct) {
    const [v] = await sql<{ unprotected: number; people: number }[]>`
      select (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
              where n.nspname = 'spct_private' and c.relkind = 'r' and not c.relrowsecurity) as unprotected,
             (select count(*)::int from spct_private.attendees) as people`;
    console.log(`spct_private tables without row-level security: ${v.unprotected}; attendees: ${v.people}`);
  }
  if (s.login) {
    const members = await sql<{ rolname: string }[]>`
      select r.rolname from pg_auth_members m join pg_roles r on r.oid = m.roleid where m.member = 'spct_api'::regrole`;
    const [flags] = await sql<{ inherit: boolean; bypass: boolean; superuser: boolean }[]>`
      select rolinherit as inherit, rolbypassrls as bypass, rolsuper as superuser from pg_roles where rolname = 'spct_api'`;
    console.log(`spct_api member of: ${members.map((m) => m.rolname).join(", ") || "nothing"}; inherit ${flags.inherit}, bypassrls ${flags.bypass}, superuser ${flags.superuser}`);
  }
  return s;
}

async function apply() {
  const s = await state();
  if (!s.auth) throw new Error("No auth.users: this is not a Supabase project database. Nothing applied.");
  // The schema without a record means someone ran migrations by hand: stop rather than run them twice.
  if (s.spct && !s.applied.has(version(files[0]))) {
    throw new Error("spct_private exists but no migration is recorded. Check what was run before applying anything.");
  }
  await sql`create schema if not exists supabase_migrations`;
  await sql`create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`;

  for (const f of files) {
    if (s.applied.has(version(f))) continue;
    // Each file carries its own BEGIN/COMMIT, so it goes as one simple-protocol batch.
    await sql.unsafe(readFileSync(join(dir, f), "utf8"));
    await sql`insert into supabase_migrations.schema_migrations (version, name) values (${version(f)}, ${f.slice(15, -4)})`;
    console.log(`applied  ${f}`);
  }

  const password = need("SPCT_API_DB_PASSWORD");
  if (!/^[A-Za-z0-9_-]{24,}$/.test(password)) throw new Error("SPCT_API_DB_PASSWORD should come from scripts/spct-keys.ts.");
  const [{ stmt }] = await sql<{ stmt: string }[]>`
    select format(case when exists(select 1 from pg_roles where rolname = 'spct_api')
                       then 'alter role spct_api login noinherit nobypassrls password %L'
                       else 'create role spct_api login noinherit nobypassrls password %L' end, ${password}::text) as stmt`;
  await sql.unsafe(stmt);
  await sql`grant spct_runtime to spct_api`;
  console.log("spct_api login ready (NOINHERIT; each transaction sets the spct_runtime role).");
  console.log("");
  await check();
}

try {
  if (command === "check") await check();
  else await apply();
} finally {
  await sql.end();
}
