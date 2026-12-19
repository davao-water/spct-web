import type { SessionOp } from "../../supabase/functions/_shared/spct/context.ts";
import { hmac, randomToken, safeEqual } from "../../supabase/functions/_shared/spct/crypto.ts";
import { signEnvelope, type EnvelopeContext } from "../../supabase/functions/_shared/spct/envelope.ts";

/**
 * The same-origin gateway (Vercel function in production, Vite middleware locally). It owns HTTP:
 * the guest session, CSRF, origin and size checks, and cookies. It holds no business rules; it signs
 * what it vouches for and forwards it to the Edge API.
 */
export interface GatewayOptions {
  secret: Uint8Array<ArrayBuffer>;
  /** The site's own origin, e.g. https://spctalumni.org; mutations from anywhere else are refused. */
  appOrigin: string;
  secureCookies: boolean;
  /** Local PGlite rehearsal: the app offers the rehearsal sign-in instead of Supabase Auth. */
  rehearsal?: boolean;
  /** Sends the signed request to the Edge API and returns its answer. */
  forward: (signed: { method: string; url: string; body: string; headers: Record<string, string> }) => Promise<{
    status: number;
    body: string;
    sessions: SessionOp[];
  }>;
}

const COOKIE = { guest: "spct_guest", organizer: "spct_session", staff: "spct_staff", display: "spct_display" } as const;
const MAX_BODY = 64 * 1024;
const GUEST_MAX_AGE = 30 * 24 * 60 * 60;
const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookie(name: string, value: string, maxAge: number, secure: boolean) {
  return `${name}=${encodeURIComponent(value)}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

const json = (status: number, payload: unknown, headers: Headers = new Headers()) => {
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify(payload), { status, headers });
};

const refuse = (status: number, code: string, message: string) => json(status, { code, message, requestId: crypto.randomUUID() });

async function guestFrom(secret: Uint8Array<ArrayBuffer>, raw: string | undefined): Promise<string | undefined> {
  const [id, sig] = (raw ?? "").split(".");
  if (!id || !sig) return undefined;
  return safeEqual(sig, await hmac(secret, `guest:${id}`)) ? id : undefined;
}

export const csrfToken = (secret: Uint8Array<ArrayBuffer>, guestId: string) => hmac(secret, `csrf:${guestId}`);

export async function handleGateway(request: Request, opts: GatewayOptions): Promise<Response> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith("/api/v1/")) return refuse(404, "not_found", "That address doesn’t exist.");
  const route = url.pathname.slice("/api/v1".length);
  const method = request.method.toUpperCase();
  const cookies = parseCookies(request.headers.get("cookie"));
  const headers = new Headers();

  let guestId = await guestFrom(opts.secret, cookies[COOKIE.guest]);

  // Bootstrap: the SPA's first call. Sets the guest session and returns the CSRF token for it.
  if (route === "/session" && method === "GET") {
    if (!guestId) {
      guestId = randomToken(18);
      headers.append("set-cookie", cookie(COOKIE.guest, `${guestId}.${await hmac(opts.secret, `guest:${guestId}`)}`, GUEST_MAX_AGE, opts.secureCookies));
    }
    return json(200, { csrfToken: await csrfToken(opts.secret, guestId), rehearsal: opts.rehearsal === true }, headers);
  }
  if (!route.startsWith("/events/")) return refuse(404, "not_found", "That address doesn’t exist.");

  if (MUTATING.has(method)) {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    if (origin ? origin !== opts.appOrigin : site !== null && site !== "same-origin") {
      return refuse(403, "bad_origin", "Requests must come from this site.");
    }
    const csrf = request.headers.get("x-csrf-token") ?? "";
    if (!guestId || !safeEqual(csrf, await csrfToken(opts.secret, guestId))) {
      return refuse(403, "csrf", "Your page expired. Reload and try again.");
    }
  }
  if (!guestId) guestId = "anonymous-read";

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_BODY) return refuse(413, "too_large", "That request is too large.");
  const body = MUTATING.has(method) ? await request.text() : "";
  if (new TextEncoder().encode(body).length > MAX_BODY) return refuse(413, "too_large", "That request is too large.");

  const context: EnvelopeContext = {
    guestId,
    organizerToken: cookies[COOKIE.organizer] || undefined,
    staffToken: cookies[COOKIE.staff] || undefined,
    displayToken: cookies[COOKIE.display] || undefined,
    idempotencyKey: request.headers.get("idempotency-key") ?? undefined,
    ifMatch: request.headers.get("if-match") ?? undefined,
    // The Supabase token only matters to the login exchange; never forward it elsewhere.
    bearer: route.endsWith("/staff/login") ? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") : undefined,
  };
  const requestId = crypto.randomUUID();
  const signedUrl = route + url.search;
  const signed = await signEnvelope(opts.secret, { method, url: signedUrl, body, context, requestId });

  let answer;
  try {
    answer = await opts.forward({ method, url: signedUrl, body, headers: signed });
  } catch {
    // The outcome is unknown: the client keeps the same Idempotency-Key and asks again.
    return json(503, { code: "unavailable", message: "The server didn’t answer. Try again; nothing will be done twice.", requestId });
  }
  for (const op of answer.sessions) {
    const name = COOKIE[op.kind];
    headers.append("set-cookie", op.token ? cookie(name, op.token, op.maxAge ?? 3600, opts.secureCookies) : cookie(name, "", 0, opts.secureCookies));
  }
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("cache-control", "no-store");
  return new Response(answer.body, { status: answer.status, headers });
}
