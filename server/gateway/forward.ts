import type { SessionOp } from "../../supabase/functions/_shared/spct/context.ts";
import { fromB64 } from "../../supabase/functions/_shared/spct/crypto.ts";
import { serveSigned, type ServeDeps } from "../../supabase/functions/_shared/spct/serve.ts";
import type { GatewayOptions } from "./gateway.ts";

/** The Edge API returns cookie changes in this header; only the gateway reads it. */
export const SESSIONS_HEADER = "x-spct-sessions";

export function decodeSessions(value: string | null): SessionOp[] {
  if (!value) return [];
  return JSON.parse(new TextDecoder().decode(fromB64(value))) as SessionOp[];
}

/** Production: the deployed Edge Function (deployed with --no-verify-jwt; the envelope is its authentication). */
export function remoteForward(functionUrl: string, timeoutMs = 10_000): GatewayOptions["forward"] {
  return async ({ method, url, body, headers }) => {
    const res = await fetch(`${functionUrl}${url}`, {
      method,
      headers: { ...headers, ...(body ? { "content-type": "application/json" } : {}) },
      body: body || undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: res.status, body: await res.text(), sessions: decodeSessions(res.headers.get(SESSIONS_HEADER)) };
  };
}

/** Local development: the same Edge code, called in-process, still through the envelope checks. */
export function inProcessForward(deps: ServeDeps): GatewayOptions["forward"] {
  return async ({ method, url, body, headers }) => {
    const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    const served = await serveSigned(deps, { method, url, body, header: (name) => lower[name.toLowerCase()] ?? null });
    return { status: served.status, body: JSON.stringify(served.body), sessions: served.sessions };
  };
}
