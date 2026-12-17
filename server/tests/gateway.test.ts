// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "../../supabase/functions/_shared/spct/crypto.ts";
import { signEnvelope } from "../../supabase/functions/_shared/spct/envelope.ts";
import { serveSigned } from "../../supabase/functions/_shared/spct/serve.ts";
import { inProcessForward } from "../gateway/forward.ts";
import { handleGateway, type GatewayOptions } from "../gateway/gateway.ts";
import { makeEnv, registration, type Env } from "./harness.ts";

const ORIGIN = "https://spctalumni.org";
const BASE = `${ORIGIN}/api/v1/events/homecoming-2027`;
let env: Env;
let options: GatewayOptions;

beforeEach(async () => {
  env = await makeEnv();
  options = {
    secret: env.cfg.gatewaySecret,
    appOrigin: ORIGIN,
    secureCookies: true,
    forward: inProcessForward({ db: env.db, cfg: env.cfg, mailer: env.mailer, verifyStaffToken: () => Promise.reject(new Error("none")) }),
  };
});

/** A browser with a cookie jar. */
function browser() {
  const jar = new Map<string, string>();
  return {
    jar,
    async fetch(url: string, init: RequestInit & { headers?: Record<string, string> } = {}) {
      const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
      const res = await handleGateway(new Request(url, { ...init, headers: { ...(init.headers ?? {}), ...(cookie ? { cookie } : {}) } }), options);
      for (const c of res.headers.getSetCookie()) {
        const [pair] = c.split(";");
        const [k, v] = pair.split("=");
        if (/Max-Age=0/.test(c)) jar.delete(k);
        else jar.set(k, v);
      }
      return res;
    },
  };
}

async function session(b: ReturnType<typeof browser>) {
  const res = await b.fetch(`${ORIGIN}/api/v1/session`);
  return ((await res.json()) as { csrfToken: string }).csrfToken;
}

const post = (csrf: string, body: unknown, extra: Record<string, string> = {}) => ({
  method: "POST",
  body: JSON.stringify(body),
  headers: { origin: ORIGIN, "content-type": "application/json", "x-csrf-token": csrf, "idempotency-key": crypto.randomUUID().replace(/-/g, ""), ...extra },
});

describe("gateway", () => {
  it("sets a guest session, and accepts a write only with its CSRF token from this origin", async () => {
    const b = browser();
    const csrf = await session(b);
    expect(b.jar.has("spct_guest")).toBe(true);

    expect((await b.fetch(`${BASE}/registrations`, post("not-the-token", registration()))).status).toBe(403);
    expect((await b.fetch(`${BASE}/registrations`, post(csrf, registration(), { origin: "https://evil.example" }))).status).toBe(403);
    const ok = await b.fetch(`${BASE}/registrations`, post(csrf, registration()));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
  });

  it("puts the organizer session in an HttpOnly, Secure, SameSite cookie and clears it on logout", async () => {
    const b = browser();
    const csrf = await session(b);
    const reg = (await (await b.fetch(`${BASE}/registrations`, post(csrf, registration()))).json()) as { data: { challengeId: string } };
    const verify = await b.fetch(`${BASE}/access/verify`, post(csrf, { challengeId: reg.data.challengeId, code: env.mailer.codeFor("alex@example.org") }));
    expect(verify.status).toBe(200);
    const set = verify.headers.getSetCookie().find((c) => c.startsWith("spct_session="))!;
    expect(set).toMatch(/HttpOnly/);
    expect(set).toMatch(/Secure/);
    expect(set).toMatch(/SameSite=Strict/);
    expect(set).toMatch(/Path=\/api/);
    expect((await b.fetch(`${BASE}/mine`)).status).toBe(200);

    await b.fetch(`${BASE}/logout`, post(csrf, {}));
    expect(b.jar.has("spct_session")).toBe(false);
    expect((await b.fetch(`${BASE}/mine`)).status).toBe(401);
  });

  it("refuses an oversized body before forwarding it", async () => {
    const b = browser();
    const csrf = await session(b);
    const big = await b.fetch(`${BASE}/registrations`, post(csrf, { padding: "x".repeat(70 * 1024) }));
    expect(big.status).toBe(413);
  });
});

describe("edge envelope", () => {
  const deps = () => ({ db: env.db, cfg: env.cfg, mailer: env.mailer, verifyStaffToken: () => Promise.reject(new Error("none")) });
  const unsigned = { method: "GET", url: "/events/homecoming-2027/public", body: "", header: () => null };

  it("rejects a direct call without the gateway's signature", async () => {
    expect((await serveSigned(deps(), unsigned)).status).toBe(401);
  });

  it("rejects a forged, a tampered and a stale envelope", async () => {
    const context = { guestId: "g" };
    const forged = await signEnvelope(randomBytes(32), { method: "GET", url: unsigned.url, body: "", context, requestId: crypto.randomUUID() });
    expect((await serveSigned(deps(), { ...unsigned, header: (n) => forged[n] ?? null })).status).toBe(401);

    const real = await signEnvelope(env.cfg.gatewaySecret, { method: "GET", url: unsigned.url, body: "", context, requestId: crypto.randomUUID() });
    const tampered = { ...unsigned, url: "/events/homecoming-2027/attendees", header: (n: string) => real[n] ?? null };
    expect((await serveSigned(deps(), tampered)).status).toBe(401);

    const old = await signEnvelope(env.cfg.gatewaySecret, { method: "GET", url: unsigned.url, body: "", context, requestId: crypto.randomUUID() }, Date.now() - 5 * 60_000);
    expect((await serveSigned(deps(), { ...unsigned, header: (n) => old[n] ?? null })).status).toBe(401);

    expect((await serveSigned(deps(), { ...unsigned, header: (n) => real[n] ?? null })).status).toBe(200);
  });
});
