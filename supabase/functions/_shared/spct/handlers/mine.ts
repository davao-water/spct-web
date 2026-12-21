import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, notFound, unauthenticated } from "../errors.ts";
import { classmateLimit, loadEvent, requireOpen } from "../event.ts";
import { once } from "../idempotency.ts";
import { addAttendee, currentPassToken, decryptField, displayName } from "../people.ts";
import { orderSummaries } from "../merch.ts";
import { findSession } from "../sessions.ts";
import { Fields, isUuid, personName, reason } from "../validate.ts";
import { closeReviewsOf, lockCounterparts } from "./corrections.ts";
import { result, type Handler } from "./types.ts";

/** The signed-in organizer's group. Every /mine route goes through this: nobody reads another group. */
export async function requireGroup(scope: Scope, ctx: Ctx) {
  const session = await findSession(scope, ctx, "organizer", ctx.organizerToken);
  if (!session?.group_id) throw unauthenticated("Your sign-in has ended. Ask for a new code.");
  return { groupId: session.group_id, sessionId: session.id };
}

interface AttendeeRow {
  id: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  suffix: string | null;
  batch_year: number;
  is_organizer: boolean;
  status: string;
  has_pass: boolean;
  arrived_at: string | null;
}

/** An attendee of this group, or 404 (another group's ids are indistinguishable from unknown ones). */
async function groupAttendee(scope: Scope, groupId: string, id: string) {
  if (!isUuid(id)) throw notFound();
  const row = await one<AttendeeRow>(
    scope.tx,
    `select a.id, a.first_name, a.last_name, a.middle_name, a.suffix, a.batch_year, a.is_organizer, a.status,
            exists(select 1 from spct_private.passes p where p.attendee_id = a.id and p.revoked_at is null) as has_pass,
            (select h.arrived_at from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null) as arrived_at
     from spct_private.attendees a where a.id = $1 and a.group_id = $2`,
    [id, groupId],
  );
  if (!row) throw notFound();
  return row;
}

export const getMyRegistration: Handler = async (scope, ctx) => {
  const { groupId } = await requireGroup(scope, ctx);
  const event = await loadEvent(scope);
  const group = await one<{
    id: string; reference: string; first_name: string; last_name: string; middle_name: string | null; maiden_name: string | null;
    suffix: string | null; city: string | null; batch_year: number; email_cipher: string | null; phone_cipher: string | null;
    updates_opt_in: boolean; created_at: string;
  }>(
    scope.tx,
    `select id, reference, first_name, last_name, middle_name, maiden_name, suffix, city, batch_year, email_cipher, phone_cipher,
            updates_opt_in, created_at
     from spct_private.registration_groups where id = $1`,
    [groupId],
  );
  if (!group) throw unauthenticated();
  const attendees = await scope.tx.query<AttendeeRow>(
    `select a.id, a.first_name, a.last_name, a.middle_name, a.suffix, a.batch_year, a.is_organizer, a.status,
            exists(select 1 from spct_private.passes p where p.attendee_id = a.id and p.revoked_at is null) as has_pass,
            (select h.arrived_at from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null) as arrived_at
     from spct_private.attendees a
     where a.group_id = $1 and a.status <> 'merged'
     order by a.is_organizer desc, a.created_at, a.id`,
    [groupId],
  );
  const orderIds = (await scope.tx.query<{ id: string }>(
    "select o.id from spct_private.orders o join spct_private.attendees a on a.id = o.attendee_id where a.group_id = $1",
    [groupId],
  )).map((o) => o.id);
  const limit = classmateLimit(event);
  const classmates = attendees.filter((a) => !a.is_organizer && (a.status === "active" || a.status === "review")).length;
  return {
    status: 200,
    body: result(
      {
        reference: group.reference,
        contact: {
          name: { first: group.first_name, last: group.last_name, middle: group.middle_name ?? undefined, maiden: group.maiden_name ?? undefined, suffix: group.suffix ?? undefined, city: group.city ?? undefined },
          batch: group.batch_year,
          email: await decryptField(scope, ctx, "registration_groups", group.id, "email", group.email_cipher),
          phone: await decryptField(scope, ctx, "registration_groups", group.id, "phone", group.phone_cipher),
          updates: group.updates_opt_in,
        },
        registeredAt: new Date(group.created_at).toISOString(),
        attendees: attendees.map((a) => ({
          id: a.id,
          name: displayName(a),
          batch: a.batch_year,
          organizer: a.is_organizer,
          status: a.status,
          hasPass: a.has_pass,
          arrivedAt: a.arrived_at ? new Date(a.arrived_at).toISOString() : undefined,
        })),
        classmateLimit: limit,
        classmatesLeft: Math.max(0, limit - classmates),
        orders: await orderSummaries(scope, orderIds),
      },
      { id: group.id },
    ),
  };
};

/** The QR token for one person in this group. */
export const getMyPass: Handler = async (scope, ctx, req) => {
  const { groupId } = await requireGroup(scope, ctx);
  const attendee = await groupAttendee(scope, groupId, req.params.id);
  if (attendee.status !== "active") throw conflict("no_pass", attendee.status === "review" ? "This pass is waiting for a quick check by the committee." : "This person’s registration is cancelled.");
  const token = await currentPassToken(scope, ctx, attendee.id);
  if (!token) throw conflict("no_pass", "This person has no pass yet.");
  const ref = await one<{ reference: string }>(scope.tx, "select reference from spct_private.registration_groups where id = $1", [groupId]);
  return {
    status: 200,
    body: result({ token, name: displayName(attendee), batch: attendee.batch_year, reference: ref?.reference }, { id: attendee.id }),
  };
};

/** One more classmate, while registration is open and under the limit (checked with the group locked). */
export const addClassmate: Handler = async (scope, ctx, req) => {
  const { groupId } = await requireGroup(scope, ctx);
  const event = await loadEvent(scope);
  requireOpen(event, "online", ctx.now());
  const f = new Fields();
  const name = personName(req.body, "", f);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `group:${groupId}` }, req.body, async () => {
    const group = await one<{ batch_year: number }>(
      scope.tx,
      "select batch_year from spct_private.registration_groups where id = $1 for update",
      [groupId],
    );
    if (!group) throw unauthenticated();
    const [{ n }] = await scope.tx.query<{ n: number }>(
      "select count(*)::int as n from spct_private.attendees where group_id = $1 and not is_organizer and status in ('active','review')",
      [groupId],
    );
    if (n >= classmateLimit(event)) throw conflict("classmate_limit", `You’ve registered the most classmates allowed (${classmateLimit(event)}).`);
    const added = await addAttendee(scope, ctx, groupId, { ...name, batch: group.batch_year }, false);
    await audit(scope, ctx, { groupId, action: "attendee.added", targetType: "attendee", targetId: added.id, details: { status: added.status } });
    return { status: 200, body: result({ status: added.status }, { id: added.id, status: added.status }) };
  });
};

/** Takes one person off the list. Their pass stops working; someone who already arrived can’t be cancelled. */
export const cancelMyAttendee: Handler = async (scope, ctx, req) => {
  const { groupId } = await requireGroup(scope, ctx);
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `group:${groupId}` }, req.body, async () => {
    const attendee = await groupAttendee(scope, groupId, req.params.id);
    await lockCounterparts(scope, attendee.id);
    if (attendee.arrived_at) throw conflict("already_arrived", "This person has already checked in.");
    if (attendee.status === "cancelled") return { status: 200, body: result({ status: "cancelled" }, { id: attendee.id, status: "cancelled" }) };
    const now = ctx.now().toISOString();
    await scope.tx.query("update spct_private.attendees set status = 'cancelled', version = version + 1 where id = $1", [attendee.id]);
    await scope.tx.query("update spct_private.passes set revoked_at = $2 where attendee_id = $1 and revoked_at is null", [attendee.id, now]);
    await closeReviewsOf(scope, ctx, attendee.id, null);
    await audit(scope, ctx, { groupId, action: "attendee.cancelled", targetType: "attendee", targetId: attendee.id, details: { reason: why, by: "organizer" } });
    return { status: 200, body: result({ status: "cancelled" }, { id: attendee.id, status: "cancelled" }) };
  });
};
