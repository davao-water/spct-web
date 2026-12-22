import { audit } from "../audit.ts";
import type { SessionOp } from "../context.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, forbidden, notFound, unauthenticated } from "../errors.ts";
import { once } from "../idempotency.ts";
import { normalizeEmail } from "../normalize.ts";
import { decryptField, displayName, emailKey, issuePass } from "../people.ts";
import { createSession } from "../sessions.ts";
import { batchLimited, can, requirePermission, requireStaff, type StaffContext } from "../staff.ts";
import { Fields, isUuid, object, text, uuid } from "../validate.ts";
import { paging } from "../paging.ts";
import { sealStaffEmail } from "./admin.ts";
import { errorReply, result, type Handler } from "./types.ts";

async function loginEvent(scope: Scope, staffId: string | null, outcome: string) {
  await scope.tx.query("insert into spct_private.login_events (id, staff_id, result) values ($1, $2, $3)", [
    crypto.randomUUID(),
    staffId,
    outcome,
  ]);
}

/**
 * Exchanges a verified Supabase login (signature, issuer, audience, expiry and, unless turned off
 * in local development, MFA) for an event session. Roles come only from this database, never from
 * the token. An invited staff row links to the login by email the first time.
 */
export const login: Handler = async (scope, ctx, req) => {
  if (!ctx.bearer) throw unauthenticated("Sign in first.");
  const claims = await ctx.verifyStaffToken(ctx.bearer).catch(() => {
    throw unauthenticated("Your sign-in couldn’t be verified. Sign in again.");
  });
  if (ctx.cfg.requireMfa && claims.aal !== "aal2") throw new ApiError(403, "mfa_required", "Finish the second sign-in step first.");
  const sessions: SessionOp[] = [];

  const stored = await once(scope, ctx, { method: "POST", path: req.path, actor: `auth:${claims.sub}` }, null, async () => {
    let staff = await one<{ id: string; status: string; display_name: string }>(
      scope.tx,
      "select id, status, display_name from spct_private.staff where auth_user_id = $1",
      [claims.sub],
    );
    if (!staff && claims.email) {
      staff = await one(
        scope.tx,
        `update spct_private.staff set auth_user_id = $1, status = 'active'
         where email_key = $2 and auth_user_id is null and status = 'invited'
         returning id, status, display_name`,
        [claims.sub, await emailKey(ctx, normalizeEmail(claims.email))],
      );
    }
    if (!staff) {
      await loginEvent(scope, null, "unknown");
      return errorReply(403, "not_staff", "This account isn’t on the event team.");
    }
    if (staff.status !== "active") {
      await loginEvent(scope, staff.id, `refused_${staff.status}`);
      return errorReply(403, "account_inactive", "This account is turned off. Ask an administrator.");
    }
    const assigned = await one(scope.tx, "select 1 from spct_private.assignments where staff_id = $1 limit 1", [staff.id]);
    if (!assigned) {
      await loginEvent(scope, staff.id, "no_assignment");
      return errorReply(403, "no_assignment", "You have no role in this event.");
    }
    if (claims.email) {
      // Fills in the readable email for User management the first time (rows added before milestone E,
      // or by the command line, hold only the digest). Only when the login's email is the one on file.
      const address = normalizeEmail(claims.email);
      const sealed = await one<{ id: string }>(
        scope.tx,
        "select id from spct_private.staff where id = $1 and email_cipher is null and email_key = $2",
        [staff.id, await emailKey(ctx, address)],
      );
      if (sealed) {
        await scope.tx.query("update spct_private.staff set email_cipher = $2 where id = $1", [staff.id, await sealStaffEmail(ctx, staff.id, address)]);
      }
    }
    await loginEvent(scope, staff.id, "success");
    sessions.push(await createSession(scope, ctx, { staffId: staff.id }));
    await audit(scope, ctx, { staffId: staff.id, action: "staff.login", targetType: "staff", targetId: staff.id });
    return { status: 200, body: result({ name: staff.display_name }, { id: staff.id, status: "signed_in" }) };
  });
  return { ...stored, sessions };
};

/** Who is signed in, with what they may do in this event. The app shows or hides screens from this; the API checks again anyway. */
export const staffProfile: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  return {
    status: 200,
    body: result(
      { name: staff.name, roles: staff.roles, permissions: [...staff.permissions].sort(), batches: staff.batches },
      { id: staff.staffId },
    ),
  };
};

const SORTS: Record<string, string> = {
  name: "a.last_name, a.first_name",
  batch: "a.batch_year",
  registered: "a.created_at",
  status: "a.status",
};


/** Filters then pages. A batch coordinator sees only their years, and only names. */
export const listAttendees: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "registrations", "batch", "check");
  const limited = batchLimited(staff) && !can(staff, "check");
  const q = req.query;
  const where: string[] = ["a.status <> 'merged'"];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };
  const search = q.get("q")?.trim();
  if (search) {
    const like = `%${search.toLowerCase().replace(/[%_\\]/g, (m) => `\\${m}`)}%`;
    add("(lower(a.first_name || ' ' || a.last_name) like ? or lower(g.reference) like $X)", like);
    where[where.length - 1] = where[where.length - 1].replace("$X", `$${params.length}`);
  }
  const batch = Number.parseInt(q.get("batch") ?? "", 10);
  if (Number.isInteger(batch)) add("a.batch_year = ?", batch);
  const status = q.get("status");
  if (status && ["active", "review", "cancelled"].includes(status)) add("a.status = ?", status);
  const from = q.get("from");
  if (from && !Number.isNaN(Date.parse(from))) add("a.created_at >= ?", new Date(from).toISOString());
  const through = q.get("through");
  if (through && !Number.isNaN(Date.parse(through))) add("a.created_at < ?", new Date(Date.parse(through) + 86_400_000).toISOString());
  if (limited) add("a.batch_year = any(?::int[])", `{${staff.batches.join(",")}}`);

  const sort = SORTS[q.get("sort") ?? ""] ?? SORTS.name;
  const direction = q.get("direction") === "desc" ? "desc" : "asc";
  const order = sort.split(", ").map((c) => `${c} ${direction}`).join(", ");
  const { page, pageSize, offset } = paging(q);
  const filter = where.join(" and ");

  const [{ total }] = await scope.tx.query<{ total: number }>(
    `select count(*)::int as total from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id where ${filter}`,
    params,
  );
  const rows = await scope.tx.query<{
    id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string;
    is_organizer: boolean; reference: string; source: string; created_at: string; arrived_at: string | null; has_pass: boolean;
  }>(
    `select a.id, a.first_name, a.last_name, a.suffix, a.batch_year, a.status, a.is_organizer, g.reference, g.source, a.created_at,
            (select h.arrived_at from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null) as arrived_at,
            exists(select 1 from spct_private.passes p where p.attendee_id = a.id and p.revoked_at is null) as has_pass
     from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id
     where ${filter}
     order by ${order}, a.id
     limit ${pageSize} offset ${offset}`,
    params,
  );
  const items = rows.map((r) =>
    limited
      ? { id: r.id, name: displayName(r), batch: r.batch_year }
      : {
          id: r.id,
          name: displayName(r),
          batch: r.batch_year,
          status: r.status,
          organizer: r.is_organizer,
          reference: r.reference,
          source: r.source,
          registeredAt: new Date(r.created_at).toISOString(),
          arrivedAt: r.arrived_at ? new Date(r.arrived_at).toISOString() : undefined,
          hasPass: r.has_pass,
        },
  );
  return { status: 200, body: { items, total, page, pageSize } };
};

async function attendeeOr404(scope: Scope, id: string) {
  if (!isUuid(id)) throw notFound();
  const row = await one<{
    id: string; group_id: string; first_name: string; last_name: string; middle_name: string | null; maiden_name: string | null;
    suffix: string | null; city: string | null; batch_year: number; status: string; is_organizer: boolean; created_at: string;
    email_cipher: string | null; phone_cipher: string | null; version: number;
  }>(
    scope.tx,
    `select id, group_id, first_name, last_name, middle_name, maiden_name, suffix, city, batch_year, status, is_organizer, created_at,
            email_cipher, phone_cipher, version
     from spct_private.attendees where id = $1 and status <> 'merged'`,
    [id],
  );
  if (!row) throw notFound();
  return row;
}

function assertInBatch(staff: StaffContext, batch: number) {
  if (batchLimited(staff) && !can(staff, "check") && !staff.batches.includes(batch)) throw notFound();
}

export const attendeeDetails: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "registrations", "batch", "check");
  const a = await attendeeOr404(scope, req.params.id);
  assertInBatch(staff, a.batch_year);
  const showContact = can(staff, "contact");
  const group = await one<{ id: string; reference: string; source: string; first_name: string; last_name: string; suffix: string | null; email_cipher: string | null; phone_cipher: string | null }>(
    scope.tx,
    "select id, reference, source, first_name, last_name, suffix, email_cipher, phone_cipher from spct_private.registration_groups where id = $1",
    [a.group_id],
  );
  const history = await scope.tx.query<{ id: string; arrived_at: string; method: string; station: string; staff_name: string; void_at: string | null; reason: string | null }>(
    `select h.id, h.arrived_at, h.method, s.label as station, st.display_name as staff_name, h.void_at, h.reason
     from spct_private.attendance h
     join spct_private.stations s on s.id = h.station_id
     join spct_private.staff st on st.id = h.staff_id
     where h.attendee_id = $1 order by h.arrived_at`,
    [a.id],
  );
  const pass = await one<{ created_at: string }>(
    scope.tx,
    "select created_at from spct_private.passes where attendee_id = $1 and revoked_at is null",
    [a.id],
  );
  const duplicates = await scope.tx.query<{ id: string }>(
    "select id from spct_private.duplicate_reviews where decision = 'pending' and (left_id = $1 or right_id = $1)",
    [a.id],
  );
  if (batchLimited(staff) && !can(staff, "check")) {
    // Status and version too: a coordinator with `edit` corrects, cancels and restores in their own years, which needs If-Match.
    return { status: 200, body: result({ name: displayName(a), batch: a.batch_year, status: a.status }, { id: a.id, version: a.version }) };
  }
  return {
    status: 200,
    body: result(
      {
        name: { first: a.first_name, last: a.last_name, middle: a.middle_name ?? undefined, maiden: a.maiden_name ?? undefined, suffix: a.suffix ?? undefined, city: a.city ?? undefined },
        displayName: displayName(a),
        batch: a.batch_year,
        status: a.status,
        organizer: a.is_organizer,
        registeredAt: new Date(a.created_at).toISOString(),
        contact: showContact
          ? {
              email: await decryptField(scope, ctx, "attendees", a.id, "email", a.email_cipher),
              phone: await decryptField(scope, ctx, "attendees", a.id, "phone", a.phone_cipher),
            }
          : undefined,
        group: group && {
          id: group.id,
          reference: group.reference,
          source: group.source,
          contactName: displayName(group),
          email: showContact ? await decryptField(scope, ctx, "registration_groups", group.id, "email", group.email_cipher) : undefined,
          phone: showContact ? await decryptField(scope, ctx, "registration_groups", group.id, "phone", group.phone_cipher) : undefined,
        },
        pass: pass ? { issuedAt: new Date(pass.created_at).toISOString() } : undefined,
        attendance: history.map((h) => ({
          id: h.id,
          arrivedAt: new Date(h.arrived_at).toISOString(),
          method: h.method,
          station: h.station,
          by: h.staff_name,
          voidedAt: h.void_at ? new Date(h.void_at).toISOString() : undefined,
          reason: h.reason ?? undefined,
        })),
        pendingDuplicates: duplicates.length,
      },
      { id: a.id, version: a.version },
    ),
  };
};

/** Revokes the current QR and issues a new one atomically. Headcount doesn’t change. */
export const reissuePass: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body ?? null, async () => {
    const a = await attendeeOr404(scope, req.params.id);
    await scope.tx.query("select 1 from spct_private.attendees where id = $1 for update", [a.id]);
    if (a.status !== "active") throw conflict("not_active", "Only active registrations get a pass.");
    await issuePass(scope, ctx, a.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "pass.reissued", targetType: "attendee", targetId: a.id });
    return { status: 200, body: result({ reissued: true }, { id: a.id, status: "reissued" }) };
  });
};

export const listDuplicates: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "registrations");
  const rows = await scope.tx.query<{
    id: string; created_at: string;
    l_id: string; l_first: string; l_last: string; l_suffix: string | null; l_batch: number; l_status: string; l_ref: string; l_at: string;
    r_id: string; r_first: string; r_last: string; r_suffix: string | null; r_batch: number; r_status: string; r_ref: string; r_at: string;
  }>(
    `select d.id, d.created_at,
            l.id l_id, l.first_name l_first, l.last_name l_last, l.suffix l_suffix, l.batch_year l_batch, l.status l_status, lg.reference l_ref, l.created_at l_at,
            r.id r_id, r.first_name r_first, r.last_name r_last, r.suffix r_suffix, r.batch_year r_batch, r.status r_status, rg.reference r_ref, r.created_at r_at
     from spct_private.duplicate_reviews d
     join spct_private.attendees l on l.id = d.left_id join spct_private.registration_groups lg on lg.id = l.group_id
     join spct_private.attendees r on r.id = d.right_id join spct_private.registration_groups rg on rg.id = r.group_id
     where d.decision = 'pending' order by d.created_at`,
  );
  const side = (p: string, r: Record<string, unknown>) => ({
    id: r[`${p}_id`],
    name: displayName({ first_name: r[`${p}_first`] as string, last_name: r[`${p}_last`] as string, suffix: r[`${p}_suffix`] as string | null }),
    batch: r[`${p}_batch`],
    status: r[`${p}_status`],
    reference: r[`${p}_ref`],
    registeredAt: new Date(r[`${p}_at`] as string).toISOString(),
  });
  const items = rows.map((r) => ({ id: r.id, createdAt: new Date(r.created_at).toISOString(), left: side("l", r), right: side("r", r) }));
  return { status: 200, body: { items, total: items.length, page: 1, pageSize: Math.max(items.length, 1) } };
};

/**
 * "distinct": both people are real. Whoever was waiting in review becomes active and gets a pass
 * once no other review holds them. Merging is not built yet and is refused rather than half-done.
 */
export const resolveDuplicates: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "edit");
  const f = new Fields();
  const o = object(req.body, "", ["decision", "survivorId", "reason"], f);
  const decision = o.decision;
  if (decision !== "distinct" && decision !== "merge") f.add("decision", "Choose distinct or merge.");
  if (o.survivorId !== undefined) uuid(o.survivorId, "survivorId", f);
  const why = text(o.reason, "reason", f, { required: true, max: 500, label: "a reason" });
  f.throwIfAny();
  if (decision === "merge") throw new ApiError(501, "not_built", "Merging isn’t available yet. Mark them distinct or cancel one registration.");
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    const review = await one<{ id: string; left_id: string; right_id: string; decision: string }>(
      scope.tx,
      "select id, left_id, right_id, decision from spct_private.duplicate_reviews where id = $1 for update",
      [req.params.id],
    );
    if (!review) throw notFound();
    if (review.decision !== "pending") throw conflict("already_resolved", "Someone already resolved this pair.");
    // Lock both people in UUID order, as every other path does, so two reviewers can't deadlock.
    await scope.tx.query("select 1 from spct_private.attendees where id in ($1, $2) order by id for update", [review.left_id, review.right_id]);
    await scope.tx.query(
      "update spct_private.duplicate_reviews set decision = 'distinct', reason = $2, staff_id = $3 where id = $1",
      [review.id, why, staff.staffId],
    );
    for (const id of [review.left_id, review.right_id]) {
      const still = await one(
        scope.tx,
        "select 1 from spct_private.duplicate_reviews where decision = 'pending' and (left_id = $1 or right_id = $1)",
        [id],
      );
      const activated = still
        ? undefined
        : await one<{ id: string }>(
            scope.tx,
            "update spct_private.attendees set status = 'active', version = version + 1 where id = $1 and status = 'review' returning id",
            [id],
          );
      if (activated) await issuePass(scope, ctx, id);
    }
    await audit(scope, ctx, { staffId: staff.staffId, action: "duplicate.distinct", targetType: "duplicate_review", targetId: review.id, details: { reason: why } });
    return { status: 200, body: result({ decision: "distinct" }, { id: review.id, status: "distinct" }) };
  });
};

export const listStations: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "check", "operations", "dashboard");
  const items = await scope.tx.query<{ id: string; label: string; status: string; lead: string | null }>(
    "select id, label, status, lead from spct_private.stations order by label",
  );
  return { status: 200, body: { items, total: items.length, page: 1, pageSize: Math.max(items.length, 1) } };
};

/** Counts only. */
export const dashboard: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "dashboard");
  const [counts] = await scope.tx.query<Record<string, number>>(
    `select
       (select count(*)::int from spct_private.registration_groups) as groups,
       (select count(*)::int from spct_private.attendees where status = 'active') as active,
       (select count(*)::int from spct_private.attendees where status = 'review') as review,
       (select count(*)::int from spct_private.attendees where status = 'cancelled') as cancelled,
       (select count(*)::int from spct_private.attendance h join spct_private.attendees a on a.id = h.attendee_id
          where h.void_at is null and a.status = 'active') as present,
       (select count(*)::int from spct_private.duplicate_reviews where decision = 'pending') as duplicates`,
  );
  const sources = await scope.tx.query<{ source: string; n: number }>(
    `select g.source, count(a.id)::int as n from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id where a.status = 'active' group by g.source`,
  );
  const merch = can(staff, "orders")
    ? (await scope.tx.query<Record<string, number>>(
        `select count(*) filter (where payment <> 'cancelled')::int as orders,
                count(*) filter (where payment = 'unpaid')::int as unpaid,
                count(*) filter (where payment = 'paid')::int as paid,
                count(*) filter (where pickup = 'ready')::int as ready,
                count(*) filter (where pickup = 'partial')::int as partial,
                count(*) filter (where pickup = 'claimed')::int as claimed
         from spct_private.v_order_status`,
      ))[0]
    : undefined;
  return {
    status: 200,
    body: result({ ...counts, bySource: Object.fromEntries(sources.map((s) => [s.source, s.n])), ...(merch ? { merch } : {}) }),
  };
};

/** Local rehearsal on PGlite only: signs in as the rehearsal administrator without Supabase Auth. */
export const devLogin: Handler = async (scope, ctx) => {
  if (!ctx.cfg.devTools || ctx.cfg.dbMode !== "pglite") throw notFound();
  const staff = await one<{ id: string }>(scope.tx, "select id from spct_private.staff where status = 'active' order by created_at limit 1");
  if (!staff) throw forbidden("Run the rehearsal setup first.");
  const session = await createSession(scope, ctx, { staffId: staff.id });
  await audit(scope, ctx, { staffId: staff.id, action: "staff.login", targetType: "staff", targetId: staff.id, details: { rehearsal: true } });
  return { status: 200, body: result({ rehearsal: true }), sessions: [session] };
};

/** Captured mail, so codes can be read in local development. Never available in the Edge Function. */
export const devMail: Handler = async (scope, ctx) => {
  if (!ctx.cfg.devTools) throw notFound();
  const items = await scope.tx.query<{ id: string; recipient: string; subject: string; body: string; created_at: string }>(
    "select id, recipient, subject, body, created_at from spct_private.mail_capture order by created_at desc limit 20",
  );
  return {
    status: 200,
    body: { items: items.map((m) => ({ ...m, created_at: new Date(m.created_at).toISOString() })), total: items.length, page: 1, pageSize: 20 },
  };
};
