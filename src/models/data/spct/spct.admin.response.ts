import type { ISpctPage } from "./spct.common.model";
import type { SpctPermission } from "./spct.staff.response";

/** A staff account's state. It is global: the same in every event the person works in. */
export type StaffState = "invited" | "active" | "locked" | "disabled";

/** One role the person holds in this event. Assignments have no version column: If-Match is always 1. */
export interface IStaffRole {
  assignmentId: string;
  role: string;
  roleName: string;
  batch?: number;
  version: number;
}

/** A row of GET /staff. `linked` is false until the person's first sign-in. */
export interface IStaffMember {
  id: string;
  name: string;
  email?: string;
  status: StaffState;
  version: number;
  linked: boolean;
  roles: IStaffRole[];
  invitedAt: string;
  invitedBy?: string;
  lastLogin?: string;
  lastSeen?: string;
  activeSessions: number;
  /** The signed-in staff member's own row. */
  you: boolean;
}

/** GET /staff: the page plus counts by state over everyone, not just the filtered rows. */
export interface IStaffPage extends ISpctPage<IStaffMember> {
  counts: Record<StaffState, number>;
}

/** A global role template. Read-only: templates change by reviewed migration, never from the app. */
export interface IRoleTemplate {
  code: string;
  name: string;
  permissions: SpctPermission[];
  needsBatch: boolean;
  /** Carries `users` or `settings`: only someone with `settings` grants or removes it. */
  privileged: boolean;
}

/** GET /roles: the templates and each permission's description. */
export interface IRolesResponse extends ISpctPage<IRoleTemplate> {
  permissions: Record<string, string>;
}

/** POST /staff's data. `existing`: that email already has an account; only give it a role here. */
export interface IInviteStaffResult {
  existing: boolean;
  name: string;
}

export interface IStaffStateResult {
  status: StaffState;
  sessionsEnded?: number;
}

export interface IGrantRoleResult {
  role: string;
  batch?: number;
}

export interface IRevokeRoleResult {
  role: string;
  /** Sessions ended because the person has no role left in this event. */
  sessionsEnded: number;
}

export type SessionState = "active" | "idle" | "expired" | "revoked";

/** A row of GET /sessions: staff sign-ins only. If-Match is 1 while open, 2 once revoked. */
export interface IStaffSession {
  id: string;
  staffId: string;
  name: string;
  startedAt: string;
  lastSeen: string;
  expiresAt: string;
  revokedAt?: string;
  status: SessionState;
  /** This browser's own session. */
  current: boolean;
  version: number;
}

/** GET /profile/details: the signed-in person's own record. */
export interface IProfileDetails {
  name: string;
  email?: string;
  roles: Array<{ name: string; batch?: number }>;
  permissions: SpctPermission[];
  /** Newest first, at most ten. `result` is "success", "no_assignment" or "refused_<state>". */
  recentSignIns: Array<{ result: string; at: string }>;
  openSessions: number;
}
