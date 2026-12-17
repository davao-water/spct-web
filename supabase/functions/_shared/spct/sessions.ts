import { hmac, randomToken } from "./crypto.ts";
import type { Ctx, SessionKind, SessionOp } from "./context.ts";
import type { Scope } from "./db.ts";
import { one } from "./db.ts";

// Idle and absolute limits. A staff session also ends when the staff row or assignment changes (checked per request).
const LIMITS: Record<SessionKind, { idle: number; absolute: number }> = {
  staff: { idle: 30 * 60, absolute: 12 * 60 * 60 },
  organizer: { idle: 30 * 60, absolute: 24 * 60 * 60 },
};

export const tokenHash = (ctx: Ctx, token: string) => hmac(ctx.cfg.lookupKey, `session:${token}`);

export interface SessionRow {
  id: string;
  staff_id: string | null;
  group_id: string | null;
}

/** Stores only the token's keyed hash; the token itself goes to the gateway to set as a cookie. */
export async function createSession(
  { tx, eventId }: Scope,
  ctx: Ctx,
  owner: { staffId: string } | { groupId: string },
): Promise<SessionOp> {
  const kind: SessionKind = "staffId" in owner ? "staff" : "organizer";
  const token = randomToken();
  const now = ctx.now();
  const expires = new Date(now.getTime() + LIMITS[kind].absolute * 1000);
  await tx.query(
    `insert into spct_private.sessions (event_id, id, staff_id, group_id, token_hash, last_seen, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      eventId,
      crypto.randomUUID(),
      "staffId" in owner ? owner.staffId : null,
      "groupId" in owner ? owner.groupId : null,
      await tokenHash(ctx, token),
      now.toISOString(),
      expires.toISOString(),
    ],
  );
  return { kind, token, maxAge: LIMITS[kind].absolute };
}

/** The live session for this token, or undefined if it is unknown, revoked, idle too long or expired. */
export async function findSession(
  { tx }: Scope,
  ctx: Ctx,
  kind: SessionKind,
  token: string | undefined,
): Promise<SessionRow | undefined> {
  if (!token) return undefined;
  const now = ctx.now();
  const idleSince = new Date(now.getTime() - LIMITS[kind].idle * 1000);
  const row = await one<SessionRow>(
    tx,
    `update spct_private.sessions set last_seen = $2
     where token_hash = $1 and revoked_at is null and expires_at > $2 and last_seen > $3
       and ${kind === "staff" ? "staff_id is not null" : "group_id is not null"}
     returning id, staff_id, group_id`,
    [await tokenHash(ctx, token), now.toISOString(), idleSince.toISOString()],
  );
  return row;
}

export async function revokeSession({ tx }: Scope, ctx: Ctx, id: string) {
  await tx.query("update spct_private.sessions set revoked_at = $2 where id = $1 and revoked_at is null", [
    id,
    ctx.now().toISOString(),
  ]);
}
