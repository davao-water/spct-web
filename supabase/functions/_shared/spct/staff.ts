import type { Ctx } from "./context.ts";
import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { forbidden, unauthenticated } from "./errors.ts";
import { findSession } from "./sessions.ts";

export type Permission =
  | "monitor" | "dashboard" | "registrations" | "edit" | "contact" | "batch" | "check" | "undo"
  | "orders" | "create" | "pay" | "reverse" | "release" | "return" | "stock" | "own" | "all"
  | "raffle" | "content" | "reports" | "logs" | "users" | "settings" | "communication" | "operations";

export interface StaffContext {
  staffId: string;
  sessionId: string;
  name: string;
  permissions: Set<Permission>;
  roles: string[];
  /** Batch coordinator years; empty when the staff member has no batch-limited role. */
  batches: number[];
}

/**
 * The signed-in staff member for this event, re-read on every request: a disabled account,
 * a removed assignment or an expired session ends access at once.
 */
export async function requireStaff(scope: Scope, ctx: Ctx): Promise<StaffContext> {
  const session = await findSession(scope, ctx, "staff", ctx.staffToken);
  if (!session?.staff_id) throw unauthenticated();
  const staff = await one<{ display_name: string; status: string }>(
    scope.tx,
    "select display_name, status from spct_private.staff where id = $1",
    [session.staff_id],
  );
  if (!staff || staff.status !== "active") throw unauthenticated("Your account is no longer active.");
  const rows = await scope.tx.query<{ role_code: string; batch_year: number | null; permission: string | null }>(
    `select a.role_code, a.batch_year, rp.permission
     from spct_private.assignments a
     left join spct_private.role_permissions rp on rp.role_code = a.role_code
     where a.staff_id = $1`,
    [session.staff_id],
  );
  if (!rows.length) throw forbidden("You have no role in this event.");
  return {
    staffId: session.staff_id,
    sessionId: session.id,
    name: staff.display_name,
    permissions: new Set(rows.map((r) => r.permission).filter(Boolean) as Permission[]),
    roles: [...new Set(rows.map((r) => r.role_code))],
    batches: [...new Set(rows.map((r) => r.batch_year).filter((y): y is number => y !== null))],
  };
}

/**
 * A staff member's current permissions in this event, without a session: for background work done
 * on someone's behalf (a report export). Undefined once the account is not active.
 */
export async function permissionsOf(scope: Scope, staffId: string): Promise<{ name: string; permissions: Set<Permission> } | undefined> {
  const staff = await one<{ display_name: string; status: string }>(scope.tx, "select display_name, status from spct_private.staff where id = $1", [staffId]);
  if (!staff || staff.status !== "active") return undefined;
  const rows = await scope.tx.query<{ permission: string }>(
    `select rp.permission from spct_private.assignments a join spct_private.role_permissions rp on rp.role_code = a.role_code where a.staff_id = $1`,
    [staffId],
  );
  return { name: staff.display_name, permissions: new Set(rows.map((r) => r.permission as Permission)) };
}

export const can = (staff: StaffContext, ...any: Permission[]) => any.some((p) => staff.permissions.has(p));

export function requirePermission(staff: StaffContext, ...any: Permission[]) {
  if (!can(staff, ...any)) throw forbidden();
}

/** A batch coordinator without broad registration access sees only their years. */
export const batchLimited = (staff: StaffContext) => !can(staff, "registrations") && can(staff, "batch");
