// @vitest-environment node
// Milestone E, Acceptance.md E.3: "Never import demo records into production. Confirm production has
// no preview credentials or role impersonation shortcuts." Checked here on every test run rather than
// once by hand: the configuration fails closed, the production entry points can't reach the rehearsal
// code, the dev routes answer 404 in a production configuration, and no secret is a browser variable.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../supabase/functions/_shared/spct/config.ts";
import { randomBytes, toB64url } from "../../supabase/functions/_shared/spct/crypto.ts";
import { body, makeEnv } from "./harness.ts";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const b64 = () => Buffer.from(randomBytes(32)).toString("base64");
const keys = { SPCT_GATEWAY_SECRET: b64(), SPCT_LOOKUP_KEY: b64(), SPCT_ENCRYPTION_KEY: `v1:${toB64url(randomBytes(32))}` };

describe("configuration fails closed", () => {
  it("never enables dev tools or drops MFA where the caller doesn't allow it (the Edge Functions)", () => {
    const env = { ...keys, SPCT_DEV_TOOLS: "true", SPCT_REQUIRE_MFA: "false" } as Record<string, string>;
    const cfg = loadConfig((k) => env[k], "postgres", false);
    expect(cfg).toMatchObject({ devTools: false, requireMfa: true, mailMode: "capture" });
  });

  it("never enables dev tools while mail is real, even locally", () => {
    for (const mode of ["sandbox", "live"]) {
      const env = { ...keys, SPCT_MAIL_MODE: mode, SPCT_DEV_TOOLS: "true", SPCT_REQUIRE_MFA: "false" } as Record<string, string>;
      expect(loadConfig((k) => env[k], "pglite", true)).toMatchObject({ devTools: false, requireMfa: true });
    }
  });

  it("refuses to start with missing or short keys, or an unknown mail mode", () => {
    expect(() => loadConfig(() => undefined, "postgres", false)).toThrow(/SPCT_GATEWAY_SECRET/);
    expect(() => loadConfig((k) => ({ ...keys, SPCT_LOOKUP_KEY: "c2hvcnQ=" } as Record<string, string>)[k], "postgres", false)).toThrow(/SPCT_LOOKUP_KEY/);
    expect(() => loadConfig((k) => ({ ...keys, SPCT_MAIL_MODE: "loud" } as Record<string, string>)[k], "postgres", false)).toThrow(/SPCT_MAIL_MODE/);
  });
});

describe("production entry points", () => {
  it("the Edge Functions load the production configuration and the JSON-safe driver types", () => {
    for (const fn of ["supabase/functions/spct-api/index.ts", "supabase/functions/spct-worker/index.ts"]) {
      const src = read(fn);
      expect(src, fn).toContain('loadConfig(env, "postgres", false)');
      expect(src, fn).toMatch(/types: PG_TYPES/);
      expect(src, fn).not.toMatch(/SPCT_DEV_TOOLS|devLogin|rehearsal/i);
    }
  });

  it("the Vercel gateway uses secure cookies and never offers the rehearsal sign-in", () => {
    const src = read("api/v1/[...path].ts");
    expect(src).toContain("secureCookies: true");
    expect(src).not.toMatch(/rehearsal/i);
  });

  /** Relative imports, followed through the tree. */
  function reachable(entry: string): Set<string> {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      const src = readFileSync(file, "utf8");
      for (const m of src.matchAll(/(?:import|export)[^"']*?from\s+["'](\.{1,2}\/[^"']+)["']|import\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)) {
        const spec = m[1] ?? m[2];
        const target = resolve(dirname(file), spec);
        const file2 = [target, `${target}.ts`, join(target, "index.ts")].find((p) => existsSync(p) && p.endsWith(".ts"));
        if (file2) visit(file2);
      }
    };
    visit(resolve(root, entry));
    return seen;
  }

  it("can't reach the rehearsal, the synthetic data, PGlite or the dev server from any production entry", () => {
    const forbidden = ["server/rehearsal.ts", "server/synthetic.ts", "server/db/pglite.ts", "server/dev/"].map((p) => resolve(root, p));
    for (const entry of ["supabase/functions/spct-api/index.ts", "supabase/functions/spct-worker/index.ts", "api/v1/[...path].ts"]) {
      const files = [...reachable(entry)];
      expect(files.length, entry).toBeGreaterThan(3);
      const bad = files.filter((f) => forbidden.some((p) => f.startsWith(p)));
      expect(bad, entry).toEqual([]);
    }
  });
});

describe("routes", () => {
  it("answers 404 for the rehearsal sign-in and captured mail in a production configuration", async () => {
    const env = await makeEnv();
    env.cfg.devTools = false;
    env.cfg.dbMode = "postgres";
    const b = env.browser();
    expect((await b.post("/dev/login")).status).toBe(404);
    expect((await b.get("/dev/mail")).status).toBe(404);
    // Dev tools on a real database (a misconfigured server) still has no rehearsal sign-in.
    env.cfg.devTools = true;
    expect((await b.post("/dev/login")).status).toBe(404);
  });

  it("has no route that acts as another person or previews a role", () => {
    const router = read("supabase/functions/_shared/spct/router.ts");
    const paths = [...router.matchAll(/route\("(\w+)", "([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`);
    expect(paths.length).toBeGreaterThan(80);
    expect(paths.filter((p) => /impersonat|act-?as|preview-?as|switch-?user|sudo/i.test(p))).toEqual([]);
    // The only development routes are the two that answer 404 above.
    expect(paths.filter((p) => p.includes("/dev/"))).toEqual(["POST /events/{event}/dev/login", "GET /events/{event}/dev/mail"]);
  });

  it("a staff session can't be widened: the profile reports only what the database grants", async () => {
    const env = await makeEnv();
    const cashier = await env.staff("cashier");
    const profile = body(await cashier.get("/profile")).data;
    expect(profile.roles).toEqual(["cashier"]);
    expect(profile.permissions).not.toContain("users");
    expect((await cashier.get("/staff")).status).toBe(403);
    expect((await cashier.get("/settings")).status).toBe(403);
  });
});

describe("secrets and seed data", () => {
  it("no secret is a browser (VITE_) variable, in the example env or in the app's code", () => {
    const names = [...read(".env.example").matchAll(/^(VITE_[A-Z0-9_]+)=/gm)].map((m) => m[1]);
    expect(names.filter((n) => /SECRET|SERVICE|PRIVATE|PASSWORD|ENCRYPTION|LOOKUP|GATEWAY|OWNER|POOL/.test(n))).toEqual([]);
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : []));
    const leaks = walk(join(root, "src")).filter((f) => /service_role|sb_secret_|SPCT_ENCRYPTION_KEY|SPCT_LOOKUP_KEY|SPCT_GATEWAY_SECRET|SPCT_POOL_URL|SPCT_OWNER_URL/.test(readFileSync(f, "utf8")));
    expect(leaks).toEqual([]);
  });

  it("no migration inserts people, contacts, staff, sessions, orders or payments", () => {
    const people = /INSERT INTO\s+(?:spct_private\.)?(attendees|registration_groups|staff|assignments|sessions|orders|payments|attendance|awards|auth\.users)\b/i;
    for (const file of readdirSync(join(root, "supabase", "migrations")).filter((f) => f.endsWith(".sql"))) {
      expect(read(`supabase/migrations/${file}`), file).not.toMatch(people);
    }
  });
});
