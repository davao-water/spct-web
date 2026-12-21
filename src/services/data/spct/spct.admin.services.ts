import type { ISpctPage, ISpctResult } from "../../../models/data/spct/spct.common.model";
import type {
  IGrantRoleRequest, IInviteStaffRequest, IProfileUpdateRequest, ISessionListRequest, IStaffListRequest, IStaffStateRequest,
} from "../../../models/data/spct/spct.admin.request";
import type {
  IGrantRoleResult, IInviteStaffResult, IProfileDetails, IRevokeRoleResult, IRolesResponse, IStaffPage, IStaffSession, IStaffStateResult,
} from "../../../models/data/spct/spct.admin.response";
import { spctApi, withKey, withKeyAndVersion } from "../../../utils/spct.http.utils";

/**
 * User management and My profile. Sign-in itself belongs to Supabase Auth; these only manage the
 * team record, roles in this event and sessions. Versioned writes send If-Match.
 */
export const SpctAdminServices = {
  staff: (params: IStaffListRequest) => spctApi.get<IStaffPage>("/staff", { params }).then((r) => r.data),
  /** The Result whole: its id is the person to give a role to, even when the account already existed. */
  invite: (body: IInviteStaffRequest, key: string) =>
    spctApi.post<ISpctResult<IInviteStaffResult>>("/staff", body, withKey(key)).then((r) => r.data),
  /** 409 `own_account` / `last_administrator`; 403 for another event's people or an administrator without `settings`. */
  setState: (id: string, body: IStaffStateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<IStaffStateResult>>(`/staff/${id}`, body, withKeyAndVersion(key, version)).then((r) => r.data),

  roles: () => spctApi.get<IRolesResponse>("/roles").then((r) => r.data),
  /** 409 `already_assigned` / `account_inactive`; 422 with `fields.batch` outside the event's years. */
  grant: (body: IGrantRoleRequest, key: string) =>
    spctApi.post<ISpctResult<IGrantRoleResult>>("/assignments", body, withKey(key)).then((r) => r.data),
  /** 409 `last_administrator` when nobody else could manage users or settings afterwards. */
  revoke: (assignmentId: string, version: number, key: string) =>
    spctApi.delete<ISpctResult<IRevokeRoleResult>>(`/assignments/${assignmentId}`, withKeyAndVersion(key, version)).then((r) => r.data),

  sessions: (params: ISessionListRequest) => spctApi.get<ISpctPage<IStaffSession>>("/sessions", { params }).then((r) => r.data),
  /** Signs that browser out. The current session too: then this browser is signed out. */
  endSession: (id: string, version: number, key: string) =>
    spctApi.delete<ISpctResult<{ revoked: boolean }>>(`/sessions/${id}`, withKeyAndVersion(key, version)).then((r) => r.data),

  /** The Result whole: its version goes back with PATCH /profile. */
  profileDetails: () => spctApi.get<ISpctResult<IProfileDetails>>("/profile/details").then((r) => r.data),
  updateProfile: (body: IProfileUpdateRequest, version: number, key: string) =>
    spctApi.patch<ISpctResult<{ name: string }>>("/profile", body, withKeyAndVersion(key, version)).then((r) => r.data),
};
