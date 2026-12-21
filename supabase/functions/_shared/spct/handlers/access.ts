import { audit } from "../audit.ts";
import type { Ctx, SessionOp } from "../context.ts";
import { hmac, randomDigits, safeEqual } from "../crypto.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import type { EventRow } from "../event.ts";
import { loadEvent } from "../event.ts";
import { once } from "../idempotency.ts";
import { emailKey, parseReference } from "../people.ts";
import { createSession, findSession, revokeSession } from "../sessions.ts";
import { email, Fields, object, text, uuid } from "../validate.ts";
import { errorReply, result, type Handler } from "./types.ts";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_GAP_MS = 60 * 1000;
const MAX_PER_WINDOW = 3;
const WINDOW_MS = 15 * 60 * 1000;

const codeHash = (ctx: Ctx, challengeId: string, code: string) => hmac(ctx.cfg.lookupKey, `code:${challengeId}:${code}`);

/**
 * A single-use six-digit code for one group, sent after the commit. Throttled per group:
 * a minute between codes and three per quarter hour. When throttled, nothing is sent and the
 * caller still gets a fresh id, so the response never tells anyone whether the group exists;
 * that id is an alias of the latest code still usable, so the code already emailed keeps working.
 */
export async function startChallenge(scope: Scope, ctx: Ctx, event: EventRow, groupId: string, to: string) {
  const now = ctx.now();
  const recent = await scope.tx.query<{ id: string; created_at: string; expires_at: string; used_at: string | null; attempts: number }>(
    `select id, created_at, expires_at, used_at, attempts from spct_private.challenges
     where group_id = $1 and purpose = 'access' and created_at > $2 order by created_at desc`,
    [groupId, new Date(now.getTime() - WINDOW_MS).toISOString()],
  );
  const id = crypto.randomUUID();
  const throttled =
    recent.length >= MAX_PER_WINDOW || (recent[0] && now.getTime() - Date.parse(recent[0].created_at) < RESEND_GAP_MS);
  if (throttled) {
    const usable = recent.find((c) => !c.used_at && c.attempts < MAX_ATTEMPTS && Date.parse(c.expires_at) > now.getTime());
    if (usable) {
      await scope.tx.query(
        "insert into spct_private.challenge_aliases (event_id, id, challenge_id, created_at) values ($1, $2, $3, $4)",
        [scope.eventId, id, usable.id, now.toISOString()],
      );
    }
    return { id, send: async () => {} };
  }

  const code = randomDigits(6);
  await scope.tx.query(
    `insert into spct_private.challenges (event_id, id, group_id, secret_hash, purpose, expires_at, created_at)
     values ($1, $2, $3, $4, 'access', $5, $6)`,
    [scope.eventId, id, groupId, await codeHash(ctx, id, code), new Date(now.getTime() + CODE_TTL_MS).toISOString(), now.toISOString()],
  );
  const eventId = scope.eventId;
  return {
    id,
    send: () =>
      ctx.mailer.send({
        eventId,
        kind: "access_code",
        to,
        subject: `Your ${event.title} code`,
        text: `Your code is ${code}. It works once, for 10 minutes.\n\nIf you didn’t ask for it, you can ignore this email.`,
      }),
  };
}

/** Reference + email → a code by email. Always the same answer, matched or not. */
export const requestCode: Handler = async (scope, ctx, req) => {
  const f = new Fields();
  const o = object(req.body, "", ["reference", "email"], f);
  const reference = text(o.reference, "reference", f, { required: true, max: 40, label: "your reference" });
  const address = email(o.email, "email", f, true);
  f.throwIfAny();
  const event = await loadEvent(scope);
  const after: Array<() => Promise<unknown>> = [];

  const stored = await once(scope, ctx, { method: "POST", path: req.path, actor: `guest:${ctx.guestId}` }, req.body, async () => {
    const ref = parseReference(reference!);
    const group = ref
      ? await one<{ id: string }>(
          scope.tx,
          "select id from spct_private.registration_groups where reference = $1 and email_key = $2",
          [ref, await emailKey(ctx, address!)],
        )
      : undefined;
    let challengeId: string = crypto.randomUUID();
    if (group) {
      const challenge = await startChallenge(scope, ctx, event, group.id, address!);
      challengeId = challenge.id;
      after.push(challenge.send);
    }
    return { status: 200, body: result({ challengeId }) };
  });
  return { ...stored, after };
};

const WRONG_CODE = "That code is wrong or has expired. Ask for a new one.";

/** A correct, unexpired, unused code signs the browser in to that one group. Wrong tries are counted and kept. */
export const verifyCode: Handler = async (scope, ctx, req) => {
  const f = new Fields();
  const o = object(req.body, "", ["challengeId", "code"], f);
  const challengeId = uuid(o.challengeId, "challengeId", f);
  const code = text(o.code, "code", f, { required: true, max: 12, label: "the code" })?.replace(/\s/g, "");
  f.throwIfAny();
  const sessions: SessionOp[] = [];

  const stored = await once(scope, ctx, { method: "POST", path: req.path, actor: `guest:${ctx.guestId}` }, req.body, async () => {
    const challenge = await one<{ id: string; group_id: string; secret_hash: string; attempts: number; expires_at: string; used_at: string | null }>(
      scope.tx,
      `select id, group_id, secret_hash, attempts, expires_at, used_at from spct_private.challenges
       where id = coalesce((select challenge_id from spct_private.challenge_aliases where id = $1), $1)
         and purpose = 'access' for update`,
      [challengeId],
    );
    const now = ctx.now();
    if (!challenge || challenge.used_at || Date.parse(challenge.expires_at) <= now.getTime() || challenge.attempts >= MAX_ATTEMPTS) {
      return errorReply(422, "code_invalid", WRONG_CODE);
    }
    if (!safeEqual(challenge.secret_hash, await codeHash(ctx, challenge.id, code!))) {
      await scope.tx.query("update spct_private.challenges set attempts = attempts + 1 where id = $1", [challenge.id]);
      return errorReply(422, "code_invalid", WRONG_CODE);
    }
    await scope.tx.query("update spct_private.challenges set used_at = $2 where id = $1", [challenge.id, now.toISOString()]);
    await scope.tx.query(
      "update spct_private.registration_groups set verified_at = coalesce(verified_at, $2) where id = $1",
      [challenge.group_id, now.toISOString()],
    );
    sessions.push(await createSession(scope, ctx, { groupId: challenge.group_id }));
    await audit(scope, ctx, { groupId: challenge.group_id, action: "access.verified", targetType: "registration_group", targetId: challenge.group_id });
    // The stored result never holds the session; a replayed request does not sign anyone in again.
    return { status: 200, body: result({ verified: true }, { status: "verified" }) };
  });
  return { ...stored, sessions };
};

/** Ends this browser's organizer and staff sessions for the event. */
export const logout: Handler = async (scope, ctx) => {
  const sessions: SessionOp[] = [];
  const organizer = await findSession(scope, ctx, "organizer", ctx.organizerToken);
  if (organizer) await revokeSession(scope, ctx, organizer.id);
  const staff = await findSession(scope, ctx, "staff", ctx.staffToken);
  if (staff) {
    await revokeSession(scope, ctx, staff.id);
    await audit(scope, ctx, { staffId: staff.staff_id, action: "staff.logout", targetType: "session", targetId: staff.id });
  }
  if (ctx.organizerToken) sessions.push({ kind: "organizer", token: null });
  if (ctx.staffToken) sessions.push({ kind: "staff", token: null });
  return { status: 200, body: result({ signedOut: true }), sessions };
};
