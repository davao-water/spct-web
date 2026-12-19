import { fromB64, hmac, safeEqual, sha256, toB64url } from "./crypto.ts";

/**
 * The signed envelope from the gateway to the Edge API. It covers the method, route, body
 * digest, nonce, time and the caller's context (guest id, session tokens, idempotency key),
 * so nothing the browser sends reaches the Edge API unless the gateway vouched for it.
 */
export interface EnvelopeContext {
  guestId: string;
  organizerToken?: string;
  staffToken?: string;
  displayToken?: string;
  bearer?: string;
  idempotencyKey?: string;
  /** The If-Match header: the version the caller last saw. */
  ifMatch?: string;
}

export interface Envelope {
  requestId: string;
  nonce: string;
  context: EnvelopeContext;
}

const MAX_SKEW_MS = 60_000;
const H = {
  ts: "x-spct-ts",
  nonce: "x-spct-nonce",
  requestId: "x-spct-request-id",
  context: "x-spct-context",
  signature: "x-spct-signature",
} as const;

const decoder = new TextDecoder();

async function canonical(method: string, url: string, ts: string, nonce: string, requestId: string, body: string, context: string) {
  return ["spct-envelope-v1", method.toUpperCase(), url, ts, nonce, requestId, await sha256(body), await sha256(context)].join("\n");
}

export async function signEnvelope(
  secret: Uint8Array<ArrayBuffer>,
  req: { method: string; url: string; body: string; context: EnvelopeContext; requestId: string },
  now = Date.now(),
): Promise<Record<string, string>> {
  const ts = String(now);
  const nonce = crypto.randomUUID();
  const context = toB64url(new TextEncoder().encode(JSON.stringify(req.context)));
  const signature = await hmac(secret, await canonical(req.method, req.url, ts, nonce, req.requestId, req.body, context));
  return { [H.ts]: ts, [H.nonce]: nonce, [H.requestId]: req.requestId, [H.context]: context, [H.signature]: signature };
}

/** Throws unless the envelope is authentic and fresh. Reuse of a nonce is refused later, in the database. */
export async function verifyEnvelope(
  secret: Uint8Array<ArrayBuffer>,
  req: { method: string; url: string; body: string; header: (name: string) => string | null },
  now = Date.now(),
): Promise<Envelope> {
  const ts = req.header(H.ts) ?? "";
  const nonce = req.header(H.nonce) ?? "";
  const requestId = req.header(H.requestId) ?? "";
  const context = req.header(H.context) ?? "";
  const signature = req.header(H.signature) ?? "";
  if (!ts || !nonce || !requestId || !context || !signature) throw new Error("missing envelope");
  if (Math.abs(now - Number(ts)) > MAX_SKEW_MS) throw new Error("stale envelope");
  const expected = await hmac(secret, await canonical(req.method, req.url, ts, nonce, requestId, req.body, context));
  if (!safeEqual(expected, signature)) throw new Error("bad signature");
  const parsed = JSON.parse(decoder.decode(fromB64(context))) as EnvelopeContext;
  if (typeof parsed.guestId !== "string") throw new Error("bad context");
  return { requestId, nonce, context: parsed };
}
