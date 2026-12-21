import type { StaffState } from "./spct.admin.response";

/** GET /staff. `role` is a role code, or "none" for people with no role here yet. */
export interface IStaffListRequest {
  q?: string;
  status?: StaffState;
  role?: string;
  sort?: "name" | "status" | "lastSeen" | "invited";
  direction?: "asc" | "desc";
  page: number;
  pageSize: 10 | 20 | 50 | 100;
}

/** POST /staff: an invited row. Supabase Auth sends no email from this; that is a separate step. */
export interface IInviteStaffRequest {
  name: string;
  email: string;
}

/** PATCH /staff/{id}, with the row's version as If-Match. */
export interface IStaffStateRequest {
  status: "active" | "locked" | "disabled";
  reason: string;
}

/** POST /assignments. `batch` only (and always) for a batch coordinator. */
export interface IGrantRoleRequest {
  staffId: string;
  role: string;
  batch?: number;
}

/** GET /sessions. "open" is active and idle together. */
export interface ISessionListRequest {
  status?: "open" | "active" | "idle" | "expired" | "revoked";
  q?: string;
  page: number;
  pageSize: 10 | 20 | 50 | 100;
}

/** PATCH /profile, with the profile's version as If-Match. The email must be the sign-in email. */
export interface IProfileUpdateRequest {
  name: string;
  email: string;
}
