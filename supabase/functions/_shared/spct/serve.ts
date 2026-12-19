import type { SpctConfig } from "./config.ts";
import type { SessionOp, StaffClaims } from "./context.ts";
import type { Db } from "./db.ts";
import { verifyEnvelope } from "./envelope.ts";
import type { Mailer } from "./mail.ts";
import { handle } from "./router.ts";

export interface ServeDeps {
  db: Db;
  cfg: SpctConfig;
  mailer: Mailer;
  verifyStaffToken: (token: string) => Promise<StaffClaims>;
  now?: () => Date;
}

export interface Signed {
  method: string;
  /** Path after /api/v1, with its query. */
  url: string;
  body: string;
  header: (name: string) => string | null;
}

export interface Served {
  status: number;
  body: unknown;
  sessions: SessionOp[];
}

export const MAX_BODY_BYTES = 64 * 1024;

/** The Edge API's front door: authentic envelope, size limit, JSON, then the router. */
export async function serveSigned(deps: ServeDeps, req: Signed): Promise<Served> {
  const now = deps.now ?? (() => new Date());
  let envelope;
  try {
    envelope = await verifyEnvelope(deps.cfg.gatewaySecret, req, now().getTime());
  } catch {
    // No detail: whoever is calling directly isn't the gateway.
    return { status: 401, body: { code: "unauthenticated", message: "Not accepted.", requestId: crypto.randomUUID() }, sessions: [] };
  }
  const fail = (status: number, code: string, message: string): Served => ({
    status,
    body: { code, message, requestId: envelope.requestId },
    sessions: [],
  });
  if (new TextEncoder().encode(req.body).length > MAX_BODY_BYTES) return fail(413, "too_large", "That request is too large.");
  let body: unknown;
  try {
    body = req.body ? JSON.parse(req.body) : undefined;
  } catch {
    return fail(400, "bad_json", "Send JSON.");
  }
  const c = envelope.context;
  const reply = await handle(
    {
      db: deps.db,
      cfg: deps.cfg,
      mailer: deps.mailer,
      now,
      requestId: envelope.requestId,
      guestId: c.guestId,
      organizerToken: c.organizerToken,
      staffToken: c.staffToken,
      displayToken: c.displayToken,
      bearer: c.bearer,
      idempotencyKey: c.idempotencyKey,
      ifMatch: c.ifMatch,
      verifyStaffToken: deps.verifyStaffToken,
    },
    { method: req.method.toUpperCase(), url: req.url, body, nonce: envelope.nonce },
  );
  return { status: reply.status, body: reply.body, sessions: reply.sessions ?? [] };
}
