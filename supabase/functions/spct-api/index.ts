// The SPCT Edge API. Private to the gateway: deploy with --no-verify-jwt; every request must carry
// the gateway's signed envelope, and anything else gets 401. Business rules live in ../_shared/spct.
import postgres from "npm:postgres@3.4.7";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.0";
import { loadConfig } from "../_shared/spct/config.ts";
import type { StaffClaims } from "../_shared/spct/context.ts";
import { toB64url } from "../_shared/spct/crypto.ts";
import { PG_TYPES, type Db, type Tx } from "../_shared/spct/db.ts";
import { CaptureMailer, UnavailableMailer } from "../_shared/spct/mail.ts";
import { serveSigned } from "../_shared/spct/serve.ts";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const env = (name: string) => Deno.env.get(name);
// Dev tools are never available here, whatever the environment says.
const cfg = loadConfig(env, "postgres", false);

// A pooled login with NOINHERIT and membership only in spct_runtime (see PROGRESS.md). Transaction pooling: no prepared statements.
const sql = postgres(env("SPCT_POOL_URL") ?? "", { prepare: false, max: 3, idle_timeout: 20, types: PG_TYPES });

function plain(row: Record<string, unknown>) {
  for (const [k, v] of Object.entries(row)) if (v instanceof Date) row[k] = v.toISOString();
  return row;
}

const db: Db = {
  transaction: <T>(work: (tx: Tx) => Promise<T>) =>
    sql.begin((t) =>
      work({
        query: async <R>(text: string, params: unknown[] = []) =>
          (await t.unsafe(text, params as never[])).map((r) => plain(r as Record<string, unknown>) as R),
      }),
    ) as Promise<T>,
};

const supabaseUrl = env("SUPABASE_URL") ?? "";
const issuer = `${supabaseUrl}/auth/v1`;
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

async function verifyStaffToken(token: string): Promise<StaffClaims> {
  const { payload } = await jwtVerify(token, jwks, { issuer, audience: "authenticated" });
  if (typeof payload.sub !== "string") throw new Error("no subject");
  return { sub: payload.sub, email: payload.email as string | undefined, aal: payload.aal as string | undefined };
}

const mailer = cfg.mailMode === "capture" ? new CaptureMailer(db) : new UnavailableMailer();

Deno.serve(async (req) => {
  const url = new URL(req.url);
  // The function is mounted at /spct-api; the router expects the path after /api/v1.
  const path = url.pathname.replace(/^\/(functions\/v1\/)?spct-api/, "") + url.search;
  const body = req.method === "GET" ? "" : await req.text();
  const served = await serveSigned({ db, cfg, mailer, verifyStaffToken }, {
    method: req.method,
    url: path,
    body,
    header: (name) => req.headers.get(name),
  });
  const headers = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  if (served.sessions.length) headers.set("x-spct-sessions", toB64url(new TextEncoder().encode(JSON.stringify(served.sessions))));
  return new Response(JSON.stringify(served.body), { status: served.status, headers });
});
