// What the System Settings screens read: the event's details, registration
// window and fees, the team, the Roles matrix, the audit log and the events.
import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { IStoredImage } from "../cms/cms.response";
import type { IEventStatus } from "../event/event.response";

// ─── Event ───────────────────────────────────────────────────────────────────

export interface IEventSettingsResponse {
  eventId: string;
  name: string;
  /** The public site's title; the name stands in while it's empty. */
  title?: string;
  theme: string;
  slogan: string;
  /** "2027-12-11". */
  date: string;
  /** "15:00"; empty while the time isn't announced. */
  startTime?: string;
  venue: string;
  address: string;
  mapUrl?: string;
  contactEmail: string;
  officeHours: string;
  officePhone?: string;
  logo?: IStoredImage;
  copyrightLine: string;
  gatesOpen: boolean;
}

// ─── Registration ────────────────────────────────────────────────────────────

export type IRegistrationStatus = "open" | "paused" | "closed";

export interface IRegistrationTypeSetting {
  id: string;
  name: string;
  /** The line under the name on the registration form. */
  description?: string;
  fee: number;
  maxGuests: number;
  guestFee: number;
  isAvailable: boolean;
}

export interface IPaymentMethodSetting {
  id: string;
  method: PaymentMethodEnum;
  name: string;
  accountName: string;
  /** As shown to registrants; may be masked. */
  accountNo: string;
  /** "Instant", "1–2 days". */
  hint?: string;
  isActive: boolean;
}

export interface IRegistrationSettingsResponse {
  eventId: string;
  /** "2027-08-01". */
  opensOn?: string;
  closesOn?: string;
  paymentDeadline?: string;
  capacity?: number;
  status: IRegistrationStatus;
  flagDuplicates: boolean;
  allowPayLater: boolean;
  requireProof: boolean;
  types: IRegistrationTypeSetting[];
  methods: IPaymentMethodSetting[];
}

// ─── Team and roles ──────────────────────────────────────────────────────────

/** The Roles matrix's columns, as role_permissions stores them. */
export type IPermissionModule =
  | "dashboard"
  | "registrants"
  | "payments"
  | "checkin"
  | "raffle"
  | "content"
  | "reports"
  | "exports"
  | "system";

export type IAccessLevel = "none" | "view" | "edit";

export type IPermissionMatrix = Record<IPermissionModule, IAccessLevel>;

export interface IRoleResponse {
  id: string;
  name: string;
  description?: string;
  permissions: IPermissionMatrix;
  /** Staff holding the role; a role in use can't be deleted. */
  members: number;
}

/** Invited until the person first signs in with the emailed link. */
export type IStaffStatus = "invited" | "active" | "disabled";

export interface IStaffUserResponse {
  id: string;
  fullName: string;
  email: string;
  roleId: string;
  roleName: string;
  status: IStaffStatus;
  lastActiveAt?: string;
  /** The signed-in staff member, who can't disable or remove themselves. */
  isYou: boolean;
}

// ─── Audit log ───────────────────────────────────────────────────────────────

export interface IAuditLogItemResponse {
  id: string;
  at: string;
  staffName?: string;
  /** "published", "rejected_payment"… */
  action: string;
  /** The table it touched: "announcements", "staff_users"… */
  recordType?: string;
  recordLabel?: string;
  details?: string;
}

export interface IAuditLogResponse {
  items: IAuditLogItemResponse[];
  total: number;
  page: number;
  pageSize: number;
  /** The filters' choices: everything in this event's log, not just this page. */
  staff: { id: string; name: string }[];
  actions: string[];
  recordTypes: string[];
}

// ─── Events ──────────────────────────────────────────────────────────────────

export interface IAdminEventResponse {
  id: string;
  name: string;
  theme: string;
  /** ISO time, or a bare date while the time isn't announced. */
  startsAt: string;
  venue: string;
  /** live = current, upcoming = draft, closed = archived. */
  status: IEventStatus;
  registrations: number;
}
