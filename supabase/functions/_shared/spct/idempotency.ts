import type { Ctx } from "./context.ts";
import { sha256, stableJson } from "./crypto.ts";
import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { ApiError } from "./errors.ts";

const KEY = /^[A-Za-z0-9_-]{16,100}$/;

/**
 * Runs a mutation once per Idempotency-Key, scoped to the event, verb, route and actor.
 * The reservation sits in the same transaction as the work: a concurrent retry waits on the
 * unique row, then gets the stored result. Only the minimal result is kept.
 */
export async function once<T>(
  scope: Scope,
  ctx: Ctx,
  route: { method: string; path: string; actor: string },
  body: unknown,
  work: () => Promise<T>,
): Promise<T> {
  const key = ctx.idempotencyKey;
  if (!key || !KEY.test(key)) throw new ApiError(400, "idempotency_key_required", "Send an Idempotency-Key header.");
  const scopeKey = `${route.actor}|${route.method}|${route.path}`;
  const bodyHash = await sha256(stableJson(body ?? null));
  const expires = new Date(ctx.now().getTime() + 24 * 60 * 60 * 1000).toISOString();

  const reserved = await one<{ id: string }>(
    scope.tx,
    `insert into spct_private.requests (event_id, id, scope_key, request_key, body_hash, expires_at)
     values ($1, $2, $3, $4, $5, $6)
     on conflict (event_id, scope_key, request_key) do nothing
     returning id`,
    [scope.eventId, crypto.randomUUID(), scopeKey, key, bodyHash, expires],
  );

  if (!reserved) {
    const prior = await one<{ body_hash: string; result: T | null }>(
      scope.tx,
      "select body_hash, result from spct_private.requests where scope_key = $1 and request_key = $2",
      [scopeKey, key],
    );
    if (!prior || prior.body_hash !== bodyHash) {
      throw new ApiError(422, "idempotency_mismatch", "That Idempotency-Key was already used for a different request.");
    }
    if (prior.result === null) throw new ApiError(409, "in_progress", "That request is still being processed.");
    return prior.result;
  }

  const result = await work();
  await scope.tx.query("update spct_private.requests set result = $2 where id = $1", [reserved.id, JSON.stringify(result)]);
  return result;
}
