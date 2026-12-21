import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, notFound } from "../errors.ts";
import { classmateLimit, loadEvent } from "../event.ts";
import { once } from "../idempotency.ts";
import { matchKey } from "../normalize.ts";
import { issuePass } from "../people.ts";
import { batchLimited, requirePermission, requireStaff, type StaffContext } from "../staff.ts";
import { Fields, isUuid, personName, reason } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { result, type Handler } from "./types.ts";

/**
 * Staff corrections to one person (openapi correctAttendee, cancelAttendee, restoreAttendee).
 * Each needs `edit`, the record's version in If-Match, and is audited with who and why; names are
 * listed by field only, so the trail holds no personal details.
 */

interface Locked {
  id: string; group_id: string; is_organizer: boolean; first_name: string; last_name: string; middle_name: string | null;
  maiden_name: string | null; suffix: string | null; city: string | null; batch_year: number; status: string; version: number;
  match_key: string; arrived: boolean;
}

async function lockAttendee(scope: Scope, staff: StaffContext, id: string): Promise<Locked> {
  if (!isUuid(id)) throw notFound();
  const row = await one<Locked>(
    scope.tx,
    `select a.id, a.group_id, a.is_organizer, a.first_name, a.last_name, a.middle_name, a.maiden_name, a.suffix, a.city,
            a.batch_year, a.status, a.version, a.match_key,
            exists(select 1 from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null) as arrived
     from spct_private.attendees a where a.id = $1 and a.status <> 'merged' for update of a`,
    [id],
  );
  // A batch coordinator with `edit` corrects only their own years; anyone else's record doesn't exist for them.
  if (!row || (batchLimited(staff) && !staff.batches.includes(row.batch_year))) throw notFound();
  return row;
}

/** Opens a pending review against every other live record with this name and batch. */
async function reviewMatches(scope: Scope, id: string, key: string) {
  await scope.tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`${scope.eventId}|${key}`]);
  const others = await scope.tx.query<{ id: string }>(
    "select id from spct_private.attendees where match_key = $1 and id <> $2 and status in ('active','review')",
    [key, id],
  );
  for (const other of others) {
    const [left, right] = other.id < id ? [other.id, id] : [id, other.id];
    await scope.tx.query(
      `insert into spct_private.duplicate_reviews (event_id, id, left_id, right_id, decision)
       values ($1, $2, $3, $4, 'pending') on conflict (event_id, left_id, right_id) do nothing`,
      [scope.eventId, crypto.randomUUID(), left, right],
    );
  }
  return others.length;
}

/**
 * Locks a person and everyone they share a pending review with, in UUID order as resolveDuplicates
 * does, so a cancellation and a reviewer's decision on the same pair can't deadlock.
 */
export async function lockCounterparts(scope: Scope, id: string) {
  if (!isUuid(id)) return;
  await scope.tx.query(
    `select 1 from spct_private.attendees where id = $1 or id in (
       select case when left_id = $1 then right_id else left_id end
       from spct_private.duplicate_reviews where decision = 'pending' and (left_id = $1 or right_id = $1))
     order by id for update`,
    [id],
  );
}

/**
 * A cancelled record leaves nothing to decide in its pending reviews: they close as distinct, and a
 * counterpart with no review left becomes active with a pass, as when a reviewer decides.
 */
export async function closeReviewsOf(scope: Scope, ctx: Ctx, id: string, staffId: string | null) {
  const closed = await scope.tx.query<{ other: string }>(
    `update spct_private.duplicate_reviews set decision = 'distinct', reason = 'The other registration was cancelled.', staff_id = $2
     where decision = 'pending' and (left_id = $1 or right_id = $1)
     returning case when left_id = $1 then right_id else left_id end as other`,
    [id, staffId],
  );
  for (const { other } of closed) {
    const still = await one(scope.tx, "select 1 from spct_private.duplicate_reviews where decision = 'pending' and (left_id = $1 or right_id = $1)", [other]);
    if (still) continue;
    const activated = await one(
      scope.tx,
      "update spct_private.attendees set status = 'active', version = version + 1 where id = $1 and status = 'review' returning id",
      [other],
    );
    if (activated) await issuePass(scope, ctx, other);
  }
  return closed.length;
}

const NAME_FIELDS = [["first", "first_name"], ["last", "last_name"], ["middle", "middle_name"], ["maiden", "maiden_name"], ["suffix", "suffix"], ["city", "city"]] as const;

/**
 * PATCH /attendees/{id}: corrects the name. The status and pass stay as they are (the QR carries no
 * name); a corrected name that now matches someone else opens a review for staff, never a merge.
 */
export const correctAttendee: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  const f = new Fields();
  const name = personName(req.body, "", f);
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const a = await lockAttendee(scope, staff, req.params.id);
    checkVersion(ctx, a.version);
    const changed = NAME_FIELDS.filter(([k, col]) => (name[k] ?? null) !== a[col]).map(([k]) => k);
    if (!changed.length) return { status: 200, body: result({ changed: [], reviews: 0 }, { id: a.id, version: a.version, status: a.status }) };
    const key = matchKey(name.first, name.last, a.batch_year);
    const [{ version }] = await scope.tx.query<{ version: number }>(
      `update spct_private.attendees set first_name = $2, last_name = $3, middle_name = $4, maiden_name = $5, suffix = $6, city = $7,
              match_key = $8, version = version + 1
       where id = $1 returning version`,
      [a.id, name.first, name.last, name.middle ?? null, name.maiden ?? null, name.suffix ?? null, name.city ?? null, key],
    );
    const reviews = key !== a.match_key && a.status !== "cancelled" ? await reviewMatches(scope, a.id, key) : 0;
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "attendee.corrected", targetType: "attendee", targetId: a.id, details: { fields: changed, reviews },
    });
    return { status: 200, body: result({ changed, reviews }, { id: a.id, version, status: a.status }) };
  });
};

/** POST /attendees/{id}/cancel: off the list, pass revoked. Someone already checked in can't be cancelled (undo the check-in first). */
export const cancelAttendee: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    await lockCounterparts(scope, req.params.id);
    const a = await lockAttendee(scope, staff, req.params.id);
    checkVersion(ctx, a.version);
    if (a.status === "cancelled") return { status: 200, body: result({ status: "cancelled" }, { id: a.id, version: a.version, status: "cancelled" }) };
    if (a.arrived) throw conflict("already_arrived", "This person has checked in. Undo the check-in first if it was a mistake.");
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.attendees set status = 'cancelled', version = version + 1 where id = $1 returning version",
      [a.id],
    );
    await scope.tx.query("update spct_private.passes set revoked_at = $2 where attendee_id = $1 and revoked_at is null", [a.id, ctx.now().toISOString()]);
    await closeReviewsOf(scope, ctx, a.id, staff.staffId);
    await audit(scope, ctx, { staffId: staff.staffId, action: "attendee.cancelled", targetType: "attendee", targetId: a.id, details: { reason: why, by: "staff", from: a.status } });
    return { status: 200, body: result({ status: "cancelled" }, { id: a.id, version, status: "cancelled" }) };
  });
};

/**
 * POST /attendees/{id}/restore: a cancelled person back on the list with a new pass (the old QR stays
 * revoked). Within the group's classmate limit; a name that matches someone live goes to review instead.
 */
export const restoreAttendee: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  const why = reason(req.body);
  const event = await loadEvent(scope);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    // The group first, in the same order addClassmate takes it, so the limit is counted once at a time.
    const owner = await one<{ group_id: string }>(scope.tx, "select group_id from spct_private.attendees where id = $1", [req.params.id]);
    if (!owner) throw notFound();
    await scope.tx.query("select 1 from spct_private.registration_groups where id = $1 for update", [owner.group_id]);
    const a = await lockAttendee(scope, staff, req.params.id);
    checkVersion(ctx, a.version);
    if (a.status !== "cancelled") throw conflict("not_cancelled", "Only a cancelled person can be restored.");
    if (!a.is_organizer) {
      const [{ n }] = await scope.tx.query<{ n: number }>(
        "select count(*)::int as n from spct_private.attendees where group_id = $1 and not is_organizer and status in ('active','review')",
        [a.group_id],
      );
      if (n >= classmateLimit(event)) throw conflict("classmate_limit", `This group already has the most classmates allowed (${classmateLimit(event)}).`);
    }
    const matches = await reviewMatches(scope, a.id, a.match_key);
    const status = matches ? "review" : "active";
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.attendees set status = $2, version = version + 1 where id = $1 returning version",
      [a.id, status],
    );
    if (status === "active") await issuePass(scope, ctx, a.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "attendee.restored", targetType: "attendee", targetId: a.id, details: { reason: why, status } });
    return { status: 200, body: result({ status, pass: status === "active" }, { id: a.id, version, status }) };
  });
};
