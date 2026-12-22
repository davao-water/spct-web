import type { IStatusTone } from "../../common/status/StatusPill";
import type { IStaffRole, SessionState, StaffState } from "../../../models/data/spct/spct.admin.response";
import { isSpctError } from "../../../utils/spct.error.utils";

/** Each account state as a pill: word + tone. */
export const STAFF_PILL: Record<StaffState, { label: string; tone: IStatusTone }> = {
  invited: { label: "Invited", tone: "brand" },
  active: { label: "Active", tone: "success" },
  locked: { label: "Locked", tone: "warning" },
  disabled: { label: "Disabled", tone: "neutral" },
};

export const STAFF_STATES: StaffState[] = ["active", "invited", "locked", "disabled"];

export const SESSION_PILL: Record<SessionState, { label: string; tone: IStatusTone }> = {
  active: { label: "Active", tone: "success" },
  idle: { label: "Idle", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
  revoked: { label: "Ended", tone: "neutral" },
};

/**
 * Permission names for anyone who can't read GET /roles (it needs `users` or `settings`), worded
 * as the database describes them, in the order the kit lists them. The matrix uses the server's.
 */
export const PERMISSION_LABEL: Record<string, string> = {
  monitor: "Control live event monitor",
  dashboard: "Event dashboard",
  registrations: "View alumni records",
  edit: "Manage registrations",
  contact: "View contact details",
  batch: "Assigned batch only",
  check: "Check in attendees",
  undo: "Correct attendance",
  orders: "View orders",
  create: "Create and cancel orders",
  pay: "Record payments",
  reverse: "Reverse payments",
  release: "Prepare and release items",
  return: "Reverse releases",
  stock: "Manage products and stock",
  own: "Own collections",
  all: "All collections",
  raffle: "Manage raffle draws",
  content: "Edit website content",
  reports: "All event reports",
  logs: "Read activity log",
  users: "Manage users and roles",
  settings: "Manage event configuration",
  communication: "Manage communications",
  operations: "Coordinate event day",
};

const PERMISSION_ORDER = Object.keys(PERMISSION_LABEL);

/** Permissions in the kit's order; any the app doesn't know yet go last, alphabetically. */
export const orderPermissions = (codes: string[]) =>
  [...codes].sort((a, b) => {
    const ia = PERMISSION_ORDER.indexOf(a);
    const ib = PERMISSION_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

const SIGN_IN_RESULT: Record<string, { label: string; tone: IStatusTone }> = {
  success: { label: "Signed in", tone: "success" },
  no_assignment: { label: "Refused: no role in this event", tone: "warning" },
  refused_invited: { label: "Refused: account not active", tone: "warning" },
  refused_locked: { label: "Refused: account locked", tone: "error" },
  refused_disabled: { label: "Refused: account disabled", tone: "error" },
};

export const signInResult = (result: string) =>
  SIGN_IN_RESULT[result] ?? { label: `Refused (${result.replace(/_/g, " ")})`, tone: "warning" as IStatusTone };

/** "Batch Coordinator · Batch 1999". */
export const roleText = (r: Pick<IStaffRole, "roleName" | "batch">) => (r.batch ? `${r.roleName} · Batch ${r.batch}` : r.roleName);

/** The read-only sign-in and session policy, as the API enforces it. Nothing here is a setting. */
export const SECURITY_POLICY: Array<{ title: string; items: string[] }> = [
  {
    title: "Signing in",
    items: [
      "Staff sign in with the emailed link, then the authenticator app's six-digit code. Both steps are required for every staff account.",
      "Passwords and PINs aren't used. Supabase Auth owns the sign-in; this portal only checks the result.",
      "The sign-in page never creates an account: only an address already invited in Supabase Auth gets a link.",
      "A new team member is invited here and in Supabase Auth with the same email; their first sign-in links the two.",
    ],
  },
  {
    title: "Sessions",
    items: [
      "A staff session ends after 30 minutes without activity.",
      "Every staff session ends 12 hours after sign-in, active or not.",
      "Locking or disabling an account, or removing someone's last role here, ends their sessions at once.",
      "Any session can be ended from the Sessions tab; ending your own signs this browser out.",
    ],
  },
  {
    title: "Who can change what",
    items: [
      "Nobody can change their own account state. Ask another administrator.",
      "The event always keeps at least one active person who can manage users and one who can change settings.",
      "Roles that manage users or settings are given and removed only by a super administrator.",
      "Role templates are the same in every event and change only through a reviewed database change.",
    ],
  },
];

/**
 * A write's refusal, worded for the operator. The API's messages already name the problem (who
 * else would be left, which event, which role), so they are shown as sent, 403s included.
 */
export const adminErrorMessage = (error: unknown, fallback: string) => {
  if (!isSpctError(error)) return fallback;
  if (error.status === 412) return "This changed since you opened it. It has been reloaded: check it and try again.";
  if (error.status === 428) return "The app didn't send this record's version. Reload the page and try again.";
  if (error.status === 0 || error.status >= 500) return fallback;
  if (error.status === 422) {
    const first = error.fields && Object.values(error.fields)[0];
    if (first) return first;
  }
  return error.message.trim() || fallback;
};

export const isStale = (error: unknown) => isSpctError(error) && error.status === 412;
