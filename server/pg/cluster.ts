// Vitest global setup for `npm run test:pg`: a real PostgreSQL 17 cluster (the embedded-postgres
// binaries, no Docker), with the checked-in migrations applied once to a template database. Every
// test then gets its own copy (CREATE DATABASE … TEMPLATE), which takes a fraction of a second.
// The cluster lives in .tmp/pg-real-<pid> and is deleted when the run ends.
import EmbeddedPostgres from "embedded-postgres";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import postgres from "postgres";
import type { TestProject } from "vitest/node";

// What a Supabase project already has and the migrations expect (the same stand-in PGlite uses).
const SUPABASE_STANDIN = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text);
`;

declare module "vitest" {
  export interface ProvidedContext {
    pgUrl: string;
  }
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });
}

export default async function setup(project: TestProject) {
  const dir = join(process.cwd(), ".tmp", `pg-real-${process.pid}`);
  rmSync(dir, { recursive: true, force: true });
  const port = await freePort();
  const password = crypto.randomUUID();
  const cluster = new EmbeddedPostgres({
    databaseDir: dir,
    port,
    user: "postgres",
    password,
    persistent: false,
    // As Supabase: UTF-8 whatever the machine's code page (Windows would otherwise pick WIN1252, which has no ₱).
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // Room for every test file's pool at once; fsync off because this cluster is thrown away.
    postgresFlags: ["-c", "max_connections=400", "-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off"],
    onLog: () => {},
    onError: (e) => {
      const text = String(e);
      if (!/^\s*$/.test(text) && !/LOG:|database system is|checkpoint/i.test(text)) console.error("[postgres]", text.trim());
    },
  });
  await cluster.initialise();
  await cluster.start();

  const base = `postgres://postgres:${encodeURIComponent(password)}@127.0.0.1:${port}`;
  const admin = postgres(`${base}/postgres`, { max: 1, onnotice: () => {} });
  await admin.unsafe("create database spct_template");
  await admin.end();
  const tpl = postgres(`${base}/spct_template`, { max: 1, onnotice: () => {} });
  await tpl.unsafe(SUPABASE_STANDIN);
  const dirMigrations = join(process.cwd(), "supabase", "migrations");
  for (const file of readdirSync(dirMigrations).filter((f) => f.endsWith(".sql")).sort()) {
    await tpl.unsafe(readFileSync(join(dirMigrations, file), "utf8"));
  }
  await tpl.end();

  project.provide("pgUrl", base);
  return async () => {
    await cluster.stop();
    rmSync(dir, { recursive: true, force: true });
  };
}
