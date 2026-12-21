import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, forbidden, notFound } from "../errors.ts";
import { loadEvent, PAYMENT_METHODS, type EventRow, type EventSettings } from "../event.ts";
import { once } from "../idempotency.ts";
import { normalizeEmail } from "../normalize.ts";
import { paging } from "../paging.ts";
import { cipherContext, emailKey } from "../people.ts";
import { revokeSession as endSession } from "../sessions.ts";
import { can, requirePermission, requireStaff, type Permission, type StaffContext } from "../staff.ts";
import { boolean, email as emailField, Fields, integer, isUuid, object, text, uuid } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { result, type Handler } from "./types.ts";

/**
 * Milestone E: user management, sessions, the signed-in person's profile and event settings.
 * Staff rows are global; an event's administrators see people with a role in this event and people
 * invited from it. Two rules hold throughout:
 *  - the event always keeps at least one active person who can manage users and one who can change
 *    settings ("nobody can lock everyone out");
 *  - a role that carries `users` or `settings` is granted, revoked or changed only by someone with
 *    `settings` ("configuration remains with super administrators").
 */

const STAFF_STATES = ["invited", "active", "locked", "disabled"] as const;
type StaffState = (typeof STAFF_STATES)[number];
const PRIVILEGED: Permission[] = ["users", "settings"];

/** A staff email isn't tied to one event, so its ciphertext is bound to the staff row alone. */
export const staffEmailContext = (staffId: string) => cipherContext("global", "staff", staffId, "email");

export async function sealStaffEmail(ctx: Ctx, staffId: string, address: string) {
  return ctx.cfg.cipher.encrypt(address, staffEmailContext(staffId));
}

async function staffEmail(ctx: Ctx, staffId: string, cipher: string | null) {
  return cipher ? ctx.cfg.cipher.decrypt(cipher, staffEmailContext(staffId)) : undefined;
}

const iso = (v: string | null | undefined) => (v ? new Date(v).toISOString() : undefined);

async function rolePermissions(scope: Scope): Promise<Map<string, Set<Permission>>> {
  const rows = await scope.tx.query<{ role_code: string; permission: string }>("select role_code, permission from spct_private.role_permissions");
  const out = new Map<string, Set<Permission>>();
  for (const r of rows) {
    if (!out.has(r.role_code)) out.set(r.role_code, new Set());
    out.get(r.role_code)!.add(r.permission as Permission);
  }
  return out;
}

const privileged = (perms: Set<Permission> | undefined) => !!perms && PRIVILEGED.some((p) => perms.has(p));

/**
 * After a change, does the event still have an active person for each of `users` and `settings`?
 * `without` leaves out one assignment, or every assignment of one staff member (a state change).
 */
async function keepsAdministrators(scope: Scope, without: { assignmentId?: string; staffId?: string }) {
  const rows = await scope.tx.query<{ permission: string }>(
    `select distinct rp.permission
     from spct_private.assignments a
     join spct_private.staff s on s.id = a.staff_id and s.status = 'active'
     join spct_private.role_permissions rp on rp.role_code = a.role_code
     where rp.permission in ('users','settings')
       and ($1::uuid is null or a.id <> $1::uuid)
       and ($2::uuid is null or a.staff_id <> $2::uuid)`,
    [without.assignmentId ?? null, without.staffId ?? null],
  );
  const left = new Set(rows.map((r) => r.permission));
  for (const p of PRIVILEGED) {
    if (!left.has(p)) {
      throw conflict("last_administrator", p === "users"
        ? "Nobody else could manage users in this event afterwards. Give that role to someone else first."
        : "Nobody else could change the event settings afterwards. Give that role to someone else first.");
    }
  }
}

/**
 * Role and account changes in one event take turns, so two administrators removing each other at
 * once can't both pass the "someone is left" check. Assignments can't be row-locked (the runtime
 * role may insert and delete them, not update), hence a transaction-scoped advisory lock. It is taken
 * before anything else, even the session check: that touches the caller's session row, which another
 * administrator holding this lock may be about to revoke (found as a deadlock on real Postgres).
 */
async function lockRoles(scope: Scope) {
  await scope.tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`roles|${scope.eventId}`]);
}

interface StaffRow {
  id: string; display_name: string; status: StaffState; email_cipher: string | null; auth_user_id: string | null;
  created_at: string; updated_at: string | null; version: number; invited_event_id: string | null; invited_by_name: string | null;
}

/** A staff member visible from this event (a role here, or invited from here), or 404. */
async function visibleStaff(scope: Scope, id: string, lock = false): Promise<StaffRow> {
  if (!isUuid(id)) throw notFound();
  const row = await one<StaffRow>(
    scope.tx,
    `select s.id, s.display_name, s.status, s.email_cipher, s.auth_user_id, s.created_at, s.updated_at, s.version, s.invited_event_id,
            ib.display_name as invited_by_name
     from spct_private.staff s left join spct_private.staff ib on ib.id = s.invited_by
     where s.id = $1
       and (exists(select 1 from spct_private.assignments a where a.staff_id = s.id) or s.invited_event_id = $2)
     ${lock ? "for update of s" : ""}`,
    [id, scope.eventId],
  );
  if (!row) throw notFound();
  return row;
}

// ── Roles ────────────────────────────────────────────────────────────────────

/** GET /roles (extension): the global role templates and what each allows. Read-only (Access-and-reports.md). */
export const listRoles: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users", "settings");
  const roles = await scope.tx.query<{ code: string; name: string }>("select code, name from spct_private.roles order by name");
  const perms = await rolePermissions(scope);
  const descriptions = await scope.tx.query<{ code: string; description: string }>("select code, description from spct_private.permissions order by code");
  const items = roles.map((r) => ({
    code: r.code,
    name: r.name,
    permissions: [...(perms.get(r.code) ?? [])].sort(),
    needsBatch: r.code === "batch_coordinator",
    privileged: privileged(perms.get(r.code)),
  }));
  return {
    status: 200,
    body: { items, total: items.length, page: 1, pageSize: Math.max(items.length, 1), permissions: Object.fromEntries(descriptions.map((d) => [d.code, d.description])) },
  };
};

// ── Staff ────────────────────────────────────────────────────────────────────

const STAFF_SORTS: Record<string, (a: StaffItem, b: StaffItem) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  status: (a, b) => a.status.localeCompare(b.status),
  lastSeen: (a, b) => (a.lastSeen ?? "").localeCompare(b.lastSeen ?? ""),
  invited: (a, b) => a.invitedAt.localeCompare(b.invitedAt),
};

interface StaffItem {
  id: string; name: string; email?: string; status: StaffState; version: number; linked: boolean;
  roles: Array<{ assignmentId: string; role: string; roleName: string; batch?: number; version: number }>;
  invitedAt: string; invitedBy?: string; lastLogin?: string; lastSeen?: string; activeSessions: number; you: boolean;
}

/** GET /staff: everyone with a role in this event and everyone invited from it, with their roles here. */
export const listStaff: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  const rows = await scope.tx.query<StaffRow & { last_login: string | null; last_seen: string | null; active_sessions: number }>(
    `select s.id, s.display_name, s.status, s.email_cipher, s.auth_user_id, s.created_at, s.updated_at, s.version, s.invited_event_id,
            ib.display_name as invited_by_name,
            (select max(l.at_time) from spct_private.login_events l where l.staff_id = s.id and l.result = 'success') as last_login,
            (select max(x.last_seen) from spct_private.sessions x where x.staff_id = s.id) as last_seen,
            (select count(*)::int from spct_private.sessions x where x.staff_id = s.id and x.revoked_at is null and x.expires_at > $2) as active_sessions
     from spct_private.staff s left join spct_private.staff ib on ib.id = s.invited_by
     where exists(select 1 from spct_private.assignments a where a.staff_id = s.id) or s.invited_event_id = $1`,
    [scope.eventId, ctx.now().toISOString()],
  );
  const assignments = await scope.tx.query<{ id: string; staff_id: string; role_code: string; name: string; batch_year: number | null }>(
    `select a.id, a.staff_id, a.role_code, r.name, a.batch_year
     from spct_private.assignments a join spct_private.roles r on r.code = a.role_code order by r.name, a.batch_year`,
  );
  const all: StaffItem[] = [];
  for (const r of rows) {
    all.push({
      id: r.id,
      name: r.display_name,
      email: await staffEmail(ctx, r.id, r.email_cipher),
      status: r.status,
      version: r.version,
      linked: !!r.auth_user_id,
      roles: assignments.filter((a) => a.staff_id === r.id).map((a) => ({
        assignmentId: a.id, role: a.role_code, roleName: a.name, ...(a.batch_year !== null ? { batch: a.batch_year } : {}), version: 1,
      })),
      invitedAt: new Date(r.created_at).toISOString(),
      invitedBy: r.invited_by_name ?? undefined,
      lastLogin: iso(r.last_login),
      lastSeen: iso(r.last_seen),
      activeSessions: r.active_sessions,
      you: r.id === staff.staffId,
    });
  }
  const q = req.query;
  const search = q.get("q")?.trim().toLowerCase();
  const status = q.get("status");
  if (status && !(STAFF_STATES as readonly string[]).includes(status)) throw new ApiError(422, "invalid", "Choose a status.", { status: "Choose a status." });
  const role = q.get("role");
  const filtered = all.filter((s) =>
    (!search || s.name.toLowerCase().includes(search) || (s.email ?? "").includes(search)) &&
    (!status || s.status === status) &&
    (!role || (role === "none" ? s.roles.length === 0 : s.roles.some((x) => x.role === role))));
  const sort = STAFF_SORTS[q.get("sort") ?? ""] ?? STAFF_SORTS.name;
  const dir = q.get("direction") === "desc" ? -1 : 1;
  filtered.sort((a, b) => dir * sort(a, b) || a.id.localeCompare(b.id));
  const { page, pageSize, offset } = paging(q);
  const counts = Object.fromEntries(STAFF_STATES.map((s) => [s, all.filter((x) => x.status === s).length]));
  return { status: 200, body: { items: filtered.slice(offset, offset + pageSize), total: filtered.length, page, pageSize, counts } };
};

/**
 * POST /staff: an invited row for this event. The Supabase Auth invitation (which sends email) is a
 * separate step an administrator takes in Supabase; the first sign-in with this email links the two.
 * Someone already on the team elsewhere is not duplicated: they appear here once given a role.
 */
export const inviteStaff: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  const f = new Fields();
  const o = object(req.body, "", ["name", "email"], f);
  const name = text(o.name, "name", f, { required: true, max: 80, label: "a name" });
  const address = emailField(o.email, "email", f, true);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const key = await emailKey(ctx, address!);
    const existing = await one<{ id: string; status: StaffState; display_name: string }>(
      scope.tx,
      "select id, status, display_name from spct_private.staff where email_key = $1 for update",
      [key],
    );
    if (existing) {
      // An existing account is reused, never re-invited: only its roles here change.
      return { status: 200, body: result({ existing: true, name: existing.display_name }, { id: existing.id, version: 1, status: existing.status }) };
    }
    const id = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.staff (id, email_key, email_cipher, display_name, status, invited_event_id, invited_by, created_at)
       values ($1, $2, $3, $4, 'invited', $5, $6, $7)`,
      [id, key, await sealStaffEmail(ctx, id, address!), name, scope.eventId, staff.staffId, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "staff.invited", targetType: "staff", targetId: id });
    return { status: 200, body: result({ existing: false, name }, { id, version: 1, status: "invited" }) };
  });
};

/**
 * PATCH /staff/{id} {status, reason}: lock, disable or reactivate an account. The state is global,
 * so it needs `users` in every event where the person has a role; locking or disabling ends their
 * sessions here at once (and everywhere else on their next request, which re-reads the account).
 */
export const setStaffState: Handler = async (scope, ctx, req) => {
  await lockRoles(scope);
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  const f = new Fields();
  const o = object(req.body, "", ["status", "reason"], f);
  const status = o.status as StaffState;
  if (!["active", "locked", "disabled"].includes(status)) f.add("status", "Choose active, locked or disabled.");
  const why = text(o.reason, "reason", f, { required: true, max: 500, label: "a reason" });
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const target = await visibleStaff(scope, req.params.id, true);
    checkVersion(ctx, target.version);
    if (target.id === staff.staffId) throw conflict("own_account", "You can’t change your own account. Ask another administrator.");
    // The state is global: every other event this person works in must also be one this administrator manages.
    const [reach] = await scope.tx.query<{ other_events: number; managed_events: number }>(
      "select other_events, managed_events from spct_private.staff_reach($1, $2, $3)",
      [target.id, staff.staffId, scope.eventId],
    );
    if (reach.other_events > reach.managed_events) {
      throw forbidden("This person also works in an event you don’t manage. Ask an administrator there, or remove their role here instead.");
    }
    await guardPrivileged(scope, staff, target.id);
    // Reactivating someone who never signed in returns them to invited (an active row needs a linked login).
    const next: StaffState = status === "active" && !target.auth_user_id ? "invited" : status;
    if (next === target.status) {
      return { status: 200, body: result({ status: next }, { id: target.id, version: target.version, status: next }) };
    }
    if (next !== "active" && next !== "invited") await keepsAdministrators(scope, { staffId: target.id });
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.staff set status = $2, version = version + 1, updated_at = $3 where id = $1 returning version",
      [target.id, next, ctx.now().toISOString()],
    );
    let ended = 0;
    if (next === "locked" || next === "disabled") {
      const open = await scope.tx.query<{ id: string }>(
        "select id from spct_private.sessions where staff_id = $1 and revoked_at is null",
        [target.id],
      );
      for (const s of open) await endSession(scope, ctx, s.id);
      ended = open.length;
    }
    await audit(scope, ctx, {
      staffId: staff.staffId, action: `staff.${next === "invited" || next === "active" ? "reactivated" : next}`, targetType: "staff", targetId: target.id,
      details: { from: target.status, to: next, reason: why, sessionsEnded: ended },
    });
    return { status: 200, body: result({ status: next, sessionsEnded: ended }, { id: target.id, version, status: next }) };
  });
};

/** Changing a person who holds `users` or `settings` here takes `settings`. */
async function guardPrivileged(scope: Scope, actor: StaffContext, targetId: string) {
  if (can(actor, "settings")) return;
  const perms = await rolePermissions(scope);
  const held = await scope.tx.query<{ role_code: string }>("select role_code from spct_private.assignments where staff_id = $1", [targetId]);
  if (held.some((a) => privileged(perms.get(a.role_code)))) {
    throw forbidden("Only a super administrator can change an administrator’s account or roles.");
  }
}

// ── Assignments ──────────────────────────────────────────────────────────────

/** POST /assignments {staffId, role, batch?}: a role in this event. */
export const grantRole: Handler = async (scope, ctx, req) => {
  await lockRoles(scope);
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  const event = await loadEvent(scope);
  const f = new Fields();
  const o = object(req.body, "", ["staffId", "role", "batch"], f);
  const staffId = uuid(o.staffId, "staffId", f);
  const role = text(o.role, "role", f, { required: true, max: 40, label: "a role" });
  const batch = integer(o.batch, "batch", f, { min: event.min_batch, max: event.max_batch });
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const perms = await rolePermissions(scope);
    const exists = await one(scope.tx, "select 1 from spct_private.roles where code = $1", [role]);
    if (!exists) throw new ApiError(422, "invalid", "Choose a role.", { role: "Choose a role." });
    if (role === "batch_coordinator" && batch === undefined) throw new ApiError(422, "invalid", "Choose the batch they coordinate.", { batch: "Choose a graduation year." });
    if (role !== "batch_coordinator" && batch !== undefined) throw new ApiError(422, "invalid", "Only batch coordinators have a batch.", { batch: "Only for batch coordinators." });
    if (privileged(perms.get(role!)) && !can(staff, "settings")) throw forbidden("Only a super administrator can give an administrator role.");
    // Anyone on the team: invited here, or an existing account whose id an invitation returned.
    const target = await one<{ id: string; status: StaffState; display_name: string }>(
      scope.tx,
      "select id, status, display_name from spct_private.staff where id = $1 for update",
      [staffId],
    );
    if (!target) throw notFound();
    if (target.status === "disabled" || target.status === "locked") throw conflict("account_inactive", "Reactivate this account before giving it a role.");
    const dup = await one(
      scope.tx,
      "select 1 from spct_private.assignments where staff_id = $1 and role_code = $2 and batch_year is not distinct from $3",
      [target.id, role, batch ?? null],
    );
    if (dup) throw conflict("already_assigned", "They already have that role.");
    const id = crypto.randomUUID();
    await scope.tx.query(
      "insert into spct_private.assignments (event_id, id, staff_id, role_code, batch_year, created_at) values ($1, $2, $3, $4, $5, $6)",
      [scope.eventId, id, target.id, role, batch ?? null, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "role.granted", targetType: "staff", targetId: target.id, details: { role, batch } });
    return { status: 200, body: result({ role, batch }, { id, version: 1, status: "granted" }) };
  });
};

/**
 * DELETE /assignments/{id}: removes one role here. Never the last way to manage users or settings.
 * Someone left with no role here has their sessions in this event ended.
 */
export const revokeRole: Handler = async (scope, ctx, req) => {
  await lockRoles(scope);
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  return once(scope, ctx, { method: "DELETE", path: req.path, actor: `staff:${staff.staffId}` }, null, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    const a = await one<{ id: string; staff_id: string; role_code: string; batch_year: number | null }>(
      scope.tx,
      "select id, staff_id, role_code, batch_year from spct_private.assignments where id = $1",
      [req.params.id],
    );
    if (!a) throw notFound();
    checkVersion(ctx, 1);
    const perms = await rolePermissions(scope);
    if (privileged(perms.get(a.role_code)) && !can(staff, "settings")) throw forbidden("Only a super administrator can remove an administrator role.");
    await keepsAdministrators(scope, { assignmentId: a.id });
    await scope.tx.query("delete from spct_private.assignments where id = $1", [a.id]);
    const left = await one(scope.tx, "select 1 from spct_private.assignments where staff_id = $1", [a.staff_id]);
    let ended = 0;
    if (!left) {
      const open = await scope.tx.query<{ id: string }>("select id from spct_private.sessions where staff_id = $1 and revoked_at is null", [a.staff_id]);
      for (const s of open) await endSession(scope, ctx, s.id);
      ended = open.length;
    }
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "role.revoked", targetType: "staff", targetId: a.staff_id,
      details: { role: a.role_code, batch: a.batch_year ?? undefined, sessionsEnded: ended },
    });
    return { status: 200, body: result({ role: a.role_code, sessionsEnded: ended }, { id: a.id, status: "revoked" }) };
  });
};

// ── Sessions ─────────────────────────────────────────────────────────────────

type SessionState = "active" | "idle" | "expired" | "revoked";
const STAFF_IDLE_MS = 30 * 60 * 1000;
const STAFF_ABSOLUTE_MS = 12 * 60 * 60 * 1000;

/** GET /sessions: staff sign-ins to this event (organizer sessions are never listed). */
export const listSessions: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  const now = ctx.now().getTime();
  const rows = await scope.tx.query<{ id: string; staff_id: string; name: string; last_seen: string; expires_at: string; revoked_at: string | null }>(
    `select x.id, x.staff_id, s.display_name as name, x.last_seen, x.expires_at, x.revoked_at
     from spct_private.sessions x join spct_private.staff s on s.id = x.staff_id
     where x.staff_id is not null`,
  );
  const all = rows.map((r) => {
    const state: SessionState = r.revoked_at ? "revoked"
      : Date.parse(r.expires_at) <= now ? "expired"
      : Date.parse(r.last_seen) <= now - STAFF_IDLE_MS ? "idle" : "active";
    return {
      id: r.id,
      staffId: r.staff_id,
      name: r.name,
      startedAt: new Date(Date.parse(r.expires_at) - STAFF_ABSOLUTE_MS).toISOString(),
      lastSeen: new Date(r.last_seen).toISOString(),
      expiresAt: new Date(r.expires_at).toISOString(),
      revokedAt: iso(r.revoked_at),
      status: state,
      current: r.id === staff.sessionId,
      version: r.revoked_at ? 2 : 1,
    };
  });
  const q = req.query;
  const status = q.get("status");
  if (status && !["active", "idle", "expired", "revoked", "open"].includes(status)) {
    throw new ApiError(422, "invalid", "Choose a status.", { status: "Choose a status." });
  }
  const search = q.get("q")?.trim().toLowerCase();
  const filtered = all
    .filter((s) => (!status || (status === "open" ? s.status === "active" || s.status === "idle" : s.status === status)) && (!search || s.name.toLowerCase().includes(search)))
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen) || a.id.localeCompare(b.id));
  const { page, pageSize, offset } = paging(q);
  return { status: 200, body: { items: filtered.slice(offset, offset + pageSize), total: filtered.length, page, pageSize } };
};

/** DELETE /sessions/{id}: signs that browser out of this event. Your own current session too, if you choose. */
export const revokeSessionHandler: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "users");
  return once(scope, ctx, { method: "DELETE", path: req.path, actor: `staff:${staff.staffId}` }, null, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    const s = await one<{ id: string; staff_id: string | null; revoked_at: string | null }>(
      scope.tx,
      "select id, staff_id, revoked_at from spct_private.sessions where id = $1 and staff_id is not null for update",
      [req.params.id],
    );
    if (!s) throw notFound();
    checkVersion(ctx, s.revoked_at ? 2 : 1);
    if (s.revoked_at) return { status: 200, body: result({ revoked: true }, { id: s.id, version: 2, status: "revoked" }) };
    if (s.staff_id !== staff.staffId) await guardPrivileged(scope, staff, s.staff_id!);
    await endSession(scope, ctx, s.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "session.revoked", targetType: "staff", targetId: s.staff_id! });
    return { status: 200, body: result({ revoked: true }, { id: s.id, version: 2, status: "revoked" }) };
  });
};

// ── Profile ──────────────────────────────────────────────────────────────────

/** GET /profile/details (extension): the signed-in person's own record, for My profile. */
export const myProfile: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  const row = await visibleStaff(scope, staff.staffId);
  const roles = await scope.tx.query<{ id: string; name: string; batch_year: number | null }>(
    "select a.id, r.name, a.batch_year from spct_private.assignments a join spct_private.roles r on r.code = a.role_code where a.staff_id = $1 order by r.name",
    [staff.staffId],
  );
  const logins = await scope.tx.query<{ result: string; at_time: string }>(
    "select result, at_time from spct_private.login_events where staff_id = $1 order by at_time desc limit 10",
    [staff.staffId],
  );
  const sessions = await scope.tx.query<{ n: number }>(
    "select count(*)::int as n from spct_private.sessions where staff_id = $1 and revoked_at is null and expires_at > $2",
    [staff.staffId, ctx.now().toISOString()],
  );
  return {
    status: 200,
    body: result(
      {
        name: row.display_name,
        email: await staffEmail(ctx, row.id, row.email_cipher),
        roles: roles.map((r) => ({ name: r.name, ...(r.batch_year !== null ? { batch: r.batch_year } : {}) })),
        permissions: [...staff.permissions].sort(),
        recentSignIns: logins.map((l) => ({ result: l.result, at: new Date(l.at_time).toISOString() })),
        openSessions: sessions[0].n,
      },
      { id: row.id, version: row.version },
    ),
  };
};

/**
 * PATCH /profile {name, email}: the display name. The email is the sign-in identity, kept by Supabase
 * Auth; it must match the one on file (changing it is an account-recovery step, then an administrator
 * updates the team record), so a typo here can never move someone's access to another address.
 */
export const updateProfile: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  const f = new Fields();
  const o = object(req.body, "", ["name", "email"], f);
  const name = text(o.name, "name", f, { required: true, max: 80, label: "your name" });
  const address = emailField(o.email, "email", f, true);
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const row = await one<{ id: string; email_key: string; version: number; display_name: string }>(
      scope.tx,
      "select id, email_key, version, display_name from spct_private.staff where id = $1 for update",
      [staff.staffId],
    );
    if (!row) throw notFound();
    checkVersion(ctx, row.version);
    if ((await emailKey(ctx, normalizeEmail(address!))) !== row.email_key) {
      throw new ApiError(422, "invalid", "Your sign-in email can’t be changed here.", {
        email: "This is your sign-in email. To use another address, ask an administrator to invite it.",
      });
    }
    if (name === row.display_name) return { status: 200, body: result({ name }, { id: row.id, version: row.version }) };
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.staff set display_name = $2, version = version + 1, updated_at = $3 where id = $1 returning version",
      [row.id, name, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "profile.updated", targetType: "staff", targetId: row.id, details: { fields: ["name"] } });
    return { status: 200, body: result({ name }, { id: row.id, version }) };
  });
};

// ── Settings ─────────────────────────────────────────────────────────────────

const SWITCHES = ["online", "walk", "gate", "sales", "draw", "wall", "require_checkin", "repeat_winners", "time_unconfirmed"] as const;
const WINDOWS = ["online_from", "online_until", "sales_from", "sales_until"] as const;
const STATE_MOVES: Record<EventRow["state"], EventRow["state"][]> = {
  draft: ["live"],
  live: ["closed"],
  closed: ["live", "archived"],
  archived: [],
};

function settingsView(event: EventRow) {
  const s = event.settings;
  return {
    event: {
      title: event.title, venue: event.venue, startsAt: event.starts_at, zone: event.zone, state: event.state,
      hostBatch: event.host_batch, hostLabel: event.host_label, minBatch: event.min_batch, maxBatch: event.max_batch,
      nextStates: STATE_MOVES[event.state],
    },
    settings: {
      ...Object.fromEntries(SWITCHES.map((k) => [k, k === "require_checkin" ? s[k] !== false : s[k] === true])),
      ...Object.fromEntries(WINDOWS.map((k) => [k, s[k] ?? null])),
      payment_methods: s.payment_methods ?? ["cash"],
      low_stock: s.low_stock ?? 5,
      classmate_limit: s.classmate_limit ?? 10,
      consent_version: s.consent_version ?? null,
      slogan: s.slogan ?? null,
      theme: s.theme ?? null,
    },
  };
}

/** GET /settings: the event's details and switches with the version to send back. */
export const getSettings: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "settings");
  const event = await loadEvent(scope);
  return { status: 200, body: result(settingsView(event), { id: event.id, version: event.version }) };
};

const instant = (v: unknown) => typeof v === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(v) && !Number.isNaN(Date.parse(v));

/**
 * PATCH /settings {event?, settings?}: only what is sent changes. Batch range, host batch and time
 * zone change by reviewed migration only (they shape every record); admission is always free.
 */
export const changeSettings: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "settings");
  const f = new Fields();
  const body = object(req.body, "", ["event", "settings"], f);
  const ev = body.event === undefined ? {} : object(body.event, "event", ["title", "venue", "startsAt", "hostLabel", "state"], f);
  const st = body.settings === undefined ? {} : object(body.settings, "settings", [...SWITCHES, ...WINDOWS, "payment_methods", "low_stock", "classmate_limit", "consent_version", "slogan", "theme"], f);
  const eventPatch: Record<string, unknown> = {};
  if (ev.title !== undefined) eventPatch.title = text(ev.title, "event.title", f, { required: true, max: 120, label: "a title" });
  if (ev.venue !== undefined) eventPatch.venue = text(ev.venue, "event.venue", f, { required: true, max: 160, label: "a venue" });
  if (ev.hostLabel !== undefined) eventPatch.host_label = text(ev.hostLabel, "event.hostLabel", f, { required: true, max: 80, label: "the host’s name" });
  if (ev.startsAt !== undefined) {
    if (!instant(ev.startsAt)) f.add("event.startsAt", "Send a date and time with its offset.");
    else eventPatch.starts_at = new Date(ev.startsAt as string).toISOString();
  }
  if (ev.state !== undefined && !["draft", "live", "closed", "archived"].includes(ev.state as string)) f.add("event.state", "Choose draft, live, closed or archived.");
  const settingsPatch: Record<string, unknown> = {};
  const removed: string[] = [];
  for (const k of SWITCHES) if (st[k] !== undefined) settingsPatch[k] = boolean(st[k], `settings.${k}`, f);
  for (const k of WINDOWS) {
    if (st[k] === undefined) continue;
    if (st[k] === null) removed.push(k);
    else if (!instant(st[k])) f.add(`settings.${k}`, "Send a date and time with its offset, or null to remove it.");
    else settingsPatch[k] = new Date(st[k] as string).toISOString();
  }
  if (st.payment_methods !== undefined) {
    const list = st.payment_methods;
    if (!Array.isArray(list) || !list.length || list.some((m) => !PAYMENT_METHODS.includes(m)) || new Set(list).size !== list.length) {
      f.add("settings.payment_methods", "Choose at least one of cash, GCash and bank transfer, each once.");
    } else settingsPatch.payment_methods = list;
  }
  if (st.low_stock !== undefined) settingsPatch.low_stock = integer(st.low_stock, "settings.low_stock", f, { required: true, min: 0, max: 1000 });
  if (st.classmate_limit !== undefined) settingsPatch.classmate_limit = integer(st.classmate_limit, "settings.classmate_limit", f, { required: true, min: 1, max: 100 });
  for (const [k, max] of [["consent_version", 40], ["slogan", 200], ["theme", 80]] as const) {
    if (st[k] === undefined) continue;
    if (st[k] === null) removed.push(k);
    else settingsPatch[k] = text(st[k], `settings.${k}`, f, { required: true, max });
  }
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    // NO KEY UPDATE, not UPDATE: every insert in this event holds KEY SHARE on the event row through its
    // foreign key, and FOR UPDATE would wait on those, so two editors saving at once deadlocked.
    await scope.tx.query("select 1 from spct_private.events where id = $1 for no key update", [scope.eventId]);
    const event = await loadEvent(scope);
    checkVersion(ctx, event.version);
    const next = ev.state as EventRow["state"] | undefined;
    if (next && next !== event.state && !STATE_MOVES[event.state].includes(next)) {
      throw conflict("state_move", `An event that is ${event.state} can’t become ${next}.`);
    }
    for (const [from, until] of [["online_from", "online_until"], ["sales_from", "sales_until"]] as const) {
      const a = removed.includes(from) ? undefined : (settingsPatch[from] as string | undefined) ?? event.settings[from];
      const b = removed.includes(until) ? undefined : (settingsPatch[until] as string | undefined) ?? event.settings[until];
      if (a && b && Date.parse(b) <= Date.parse(a)) {
        throw new ApiError(422, "invalid", "The window ends before it starts.", { [`settings.${until}`]: "Choose a time after the opening." });
      }
    }
    const merged: EventSettings = { ...event.settings, ...(settingsPatch as EventSettings) };
    for (const k of removed) delete (merged as Record<string, unknown>)[k];
    const changed: Record<string, { from: unknown; to: unknown }> = {};
    for (const k of new Set([...Object.keys(settingsPatch), ...removed])) {
      const before = (event.settings as Record<string, unknown>)[k];
      const after = (merged as Record<string, unknown>)[k];
      if (JSON.stringify(before) !== JSON.stringify(after)) changed[`settings.${k}`] = { from: before ?? null, to: after ?? null };
    }
    const columns: Record<string, unknown> = { ...eventPatch, ...(next && next !== event.state ? { state: next } : {}) };
    const current: Record<string, unknown> = { title: event.title, venue: event.venue, host_label: event.host_label, starts_at: event.starts_at, state: event.state };
    for (const [k, v] of Object.entries(columns)) {
      if (v !== current[k]) changed[k] = { from: current[k], to: v };
      else delete columns[k];
    }
    if (!Object.keys(changed).length) {
      return { status: 200, body: result(settingsView(event), { id: event.id, version: event.version }) };
    }
    const sets = Object.keys(columns).map((k, i) => `${k} = $${i + 3}`);
    const [{ version }] = await scope.tx.query<{ version: number }>(
      `update spct_private.events set settings = $2::jsonb, version = version + 1${sets.length ? `, ${sets.join(", ")}` : ""}
       where id = $1 returning version`,
      [scope.eventId, JSON.stringify(merged), ...Object.values(columns)],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "settings.changed", targetType: "event", targetId: scope.eventId, details: { changed } });
    const updated = await loadEvent(scope);
    return { status: 200, body: result(settingsView(updated), { id: updated.id, version }) };
  });
};
