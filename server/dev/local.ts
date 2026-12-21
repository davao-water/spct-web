// Local development API behind Vite. Loaded with server.ssrLoadModule, so it is never part of the
// browser bundle, and never deployed: production uses api/v1/[...path].ts and the Edge Function.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import postgres from "postgres";
import { loadConfig } from "../../supabase/functions/_shared/spct/config.ts";
import { randomBytes, toB64url } from "../../supabase/functions/_shared/spct/crypto.ts";
import type { SpctConfig } from "../../supabase/functions/_shared/spct/config.ts";
import { PG_TYPES, type Db } from "../../supabase/functions/_shared/spct/db.ts";
import { CaptureMailer, type Mailer } from "../../supabase/functions/_shared/spct/mail.ts";
import { runWorker } from "../../supabase/functions/_shared/spct/worker.ts";
import { supabaseTokenVerifier } from "../auth.ts";
import { PostgresDb } from "../db/adapters.ts";
import { openPglite } from "../db/pglite.ts";
import { inProcessForward, remoteForward } from "../gateway/forward.ts";
import { handleGateway, type GatewayOptions } from "../gateway/gateway.ts";
import { addRehearsalStaff, contentForRehearsal, EVENT_SLUG, openForRehearsal, prizesForRehearsal, stockForRehearsal } from "../rehearsal.ts";
import { seedSynthetic } from "../synthetic.ts";

type Env = Record<string, string | undefined>;
const TMP = join(process.cwd(), ".tmp");

/** Keys for local rehearsal only, kept beside the local database so its encrypted fields stay readable. */
function rehearsalKeys(): Env {
  const file = join(TMP, "dev-keys.json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as Env;
  mkdirSync(TMP, { recursive: true });
  const keys = {
    SPCT_GATEWAY_SECRET: toB64url(randomBytes(32)),
    SPCT_LOOKUP_KEY: toB64url(randomBytes(32)),
    SPCT_ENCRYPTION_KEY: `v1:${toB64url(randomBytes(32))}`,
  };
  writeFileSync(file, JSON.stringify(keys, null, 2));
  return keys;
}

/**
 * The background worker, as Supabase Cron runs it in production: every few seconds, one pass per
 * event (scheduled content, report files, mail through the capture mailer). One loop per process,
 * however often Vite reloads this module.
 */
function startWorker(deps: { db: Db; cfg: SpctConfig; mailer: Mailer }, env: Env) {
  const holder = globalThis as unknown as { __spctWorker?: ReturnType<typeof setInterval> };
  if (holder.__spctWorker) return;
  const slugs = (env.SPCT_WORKER_EVENTS ?? EVENT_SLUG).split(",").map((s) => s.trim()).filter(Boolean);
  let busy = false;
  holder.__spctWorker = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      for (const slug of slugs) await runWorker({ ...deps, now: () => new Date() }, slug);
    } catch (e) {
      console.error("spct worker", e instanceof Error ? e.message : e);
    } finally {
      busy = false;
    }
  }, 3000);
}

async function build(env: Env): Promise<GatewayOptions> {
  const appOrigin = env.APP_ORIGIN ?? "http://localhost:5173";
  if (env.SPCT_EDGE_BASE_URL) {
    // Talk to the deployed Edge Function, exactly as production does.
    const secret = loadConfig((k) => env[k], "postgres", false).gatewaySecret;
    return { secret, appOrigin, secureCookies: false, forward: remoteForward(env.SPCT_EDGE_BASE_URL) };
  }
  if (env.SPCT_POOL_URL) {
    // The cloud development database, with the Edge code running here.
    const cfg = loadConfig((k) => env[k], "postgres", true);
    const db = new PostgresDb(postgres(env.SPCT_POOL_URL, { prepare: false, max: 3, types: PG_TYPES }));
    const supabaseUrl = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL ?? "";
    const verifyStaffToken = supabaseUrl ? supabaseTokenVerifier(supabaseUrl) : () => Promise.reject(new Error("SUPABASE_URL is not set."));
    const mailer = new CaptureMailer(db);
    startWorker({ db, cfg, mailer }, env);
    return { secret: cfg.gatewaySecret, appOrigin, secureCookies: false, forward: inProcessForward({ db, cfg, mailer, verifyStaffToken }) };
  }
  // Nothing configured: a rehearsal on PGlite, kept in .tmp/pglite between runs.
  const merged: Env = { SPCT_DEV_TOOLS: "true", SPCT_REQUIRE_MFA: "false", ...rehearsalKeys(), ...env };
  const cfg = loadConfig((k) => merged[k], "pglite", true);
  // SPCT_PGLITE_DIR (relative to the project) gives a second dev server its own rehearsal database:
  // two servers must never open the same PGlite folder.
  const dataDir = env.SPCT_PGLITE_DIR ? join(process.cwd(), env.SPCT_PGLITE_DIR) : join(TMP, "pglite");
  const fresh = !existsSync(dataDir);
  const { pg, db } = await openPglite(dataDir).catch((e: unknown) => {
    // PGlite's own message names no folder and no way out, so say both.
    throw new Error(
      `The rehearsal database in ${dataDir} can't be opened. Either another dev server is using it, or a dev server ` +
        "was killed instead of stopped with Ctrl+C and left it unreadable. Stop every dev server, move that folder " +
        "aside (or delete it to start over), and start again; or give this server its own folder with SPCT_PGLITE_DIR.",
      { cause: e },
    );
  });
  // All idempotent, so an older rehearsal database gains sales, stock and prizes too.
  await openForRehearsal(pg);
  await stockForRehearsal(pg);
  await prizesForRehearsal(pg);
  if (fresh) {
    await addRehearsalStaff(pg, cfg.lookupKey, { email: "rehearsal.admin@example.org", name: "Rehearsal Admin", role: "super_administrator" });
    await seedSynthetic(db, cfg, 60);
  }
  await contentForRehearsal(pg);
  const mailer = new CaptureMailer(db);
  startWorker({ db, cfg, mailer }, env);
  return {
    secret: cfg.gatewaySecret,
    appOrigin,
    secureCookies: false,
    rehearsal: true,
    forward: inProcessForward({ db, cfg, mailer, verifyStaffToken: () => Promise.reject(new Error("No Supabase Auth in rehearsal.")) }),
  };
}

// One instance across Vite module reloads: PGlite must not open its data directory twice.
const holder = globalThis as unknown as { __spctGateway?: Promise<GatewayOptions> };

export async function handleNode(req: IncomingMessage, res: ServerResponse, env: Env) {
  // A failed start (say, another dev server holds .tmp/pglite) is tried again on the next request,
  // instead of every request failing until restart.
  holder.__spctGateway ??= build(env).catch((e) => {
    holder.__spctGateway = undefined;
    throw e;
  });
  const options = await holder.__spctGateway;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
  const request = new Request(`http://${req.headers.host ?? "localhost"}${req.originalUrl ?? req.url}`, {
    method: req.method,
    headers,
    body: req.method === "GET" || req.method === "HEAD" ? undefined : Buffer.concat(chunks),
  });
  // Without APP_ORIGIN, the dev server's own address is the only origin allowed to write.
  const response = await handleGateway(request, env.APP_ORIGIN ? options : { ...options, appOrigin: `http://${req.headers.host}` });
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    if (key !== "set-cookie") res.setHeader(key, value);
  });
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
}

declare module "node:http" {
  interface IncomingMessage {
    originalUrl?: string;
  }
}
