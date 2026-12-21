// The SPCT background worker: scheduled content, report files and email, plus the mail provider's
// delivery callbacks. Not deployed yet (needs approval). Two callers only, each with its own secret:
//   POST /spct-worker/run                 Supabase Cron, "Authorization: Bearer <SPCT_WORKER_SECRET>"
//   POST /spct-worker/callbacks/mailjet   Mailjet's event callback, Basic auth "spct:<SPCT_CALLBACK_SECRET>"
// Deploy with --no-verify-jwt: these secrets are the authentication. Business rules live in ../_shared/spct.
import postgres from "npm:postgres@3.4.7";
import { loadConfig } from "../_shared/spct/config.ts";
import { safeEqual } from "../_shared/spct/crypto.ts";
import { PG_TYPES, type Db, type Tx } from "../_shared/spct/db.ts";
import { CaptureMailer, UnavailableMailer } from "../_shared/spct/mail.ts";
import { recordProviderEvents, runWorker, type ProviderEvent } from "../_shared/spct/worker.ts";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (req: Request) => Response | Promise<Response>): void;
};

const env = (name: string) => Deno.env.get(name);
const cfg = loadConfig(env, "postgres", false);
const sql = postgres(env("SPCT_POOL_URL") ?? "", { prepare: false, max: 2, idle_timeout: 20, types: PG_TYPES });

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

// Live sending (Mailjet Send API v3.1) is not built: it needs the committee's approval and sender setup.
const mailer = cfg.mailMode === "capture" ? new CaptureMailer(db) : new UnavailableMailer();
const deps = { db, cfg, mailer, now: () => new Date() };
// A trusted list, never taken from the request (Platform.md: "an explicit event slug from a trusted scheduled job").
const events = (env("SPCT_WORKER_EVENTS") ?? "").split(",").map((s) => s.trim()).filter(Boolean);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

function secretMatches(given: string | null, expected: string | undefined) {
  return !!expected && expected.length >= 32 && !!given && safeEqual(given, expected);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { code: "method_not_allowed" });
  const path = new URL(req.url).pathname.replace(/^\/(functions\/v1\/)?spct-worker/, "");
  if (path === "/run") {
    if (!secretMatches(req.headers.get("authorization"), `Bearer ${env("SPCT_WORKER_SECRET") ?? ""}`)) return json(401, { code: "unauthenticated" });
    const runs = [];
    for (const slug of events) runs.push({ slug, ...(await runWorker(deps, slug)) });
    // Counts only: no recipients, addresses or tokens in the response or the logs.
    return json(200, { runs: runs.map((r) => ({ slug: r.slug, activated: r.activated, expired: r.expired, exportsExpired: r.exportsExpired, jobs: r.jobs.length })) });
  }
  if (path === "/callbacks/mailjet") {
    const expected = `Basic ${btoa(`spct:${env("SPCT_CALLBACK_SECRET") ?? ""}`)}`;
    if (!secretMatches(req.headers.get("authorization"), expected)) return json(401, { code: "unauthenticated" });
    const text = await req.text();
    if (text.length > 512 * 1024) return json(413, { code: "too_large" });
    let events: ProviderEvent[];
    try {
      const parsed = JSON.parse(text);
      events = Array.isArray(parsed) ? parsed : [parsed];
    } catch {
      return json(400, { code: "bad_json" });
    }
    // Mailjet retries anything but a 200, and the receipt table makes a repeat harmless.
    return json(200, await recordProviderEvents(deps, events));
  }
  return json(404, { code: "not_found" });
});
