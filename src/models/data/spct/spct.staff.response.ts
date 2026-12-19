import type { IMerchDashboard } from "./spct.merch.response";
import type { AttendeeStatus, IPersonName, RegistrationSource } from "./spct.common.model";

export type SpctPermission =
  | "monitor" | "dashboard" | "registrations" | "edit" | "contact" | "batch" | "check" | "undo"
  | "orders" | "create" | "pay" | "reverse" | "release" | "return" | "stock" | "own" | "all"
  | "raffle" | "content" | "reports" | "logs" | "users" | "settings" | "communication" | "operations";

export interface IStaffProfileResponse {
  name: string;
  roles: string[];
  permissions: SpctPermission[];
  /** Batch coordinator years. */
  batches: number[];
}

/** A row of GET /attendees. A batch coordinator gets only id, name and batch. */
export interface IAttendeeRow {
  id: string;
  name: string;
  batch: number;
  status?: AttendeeStatus;
  organizer?: boolean;
  reference?: string;
  source?: RegistrationSource;
  registeredAt?: string;
  arrivedAt?: string;
  hasPass?: boolean;
}

export interface IAttendanceEntry {
  id: string;
  arrivedAt: string;
  method: string;
  station: string;
  by: string;
  voidedAt?: string;
  reason?: string;
}

export interface IAttendeeDetailsResponse {
  name: IPersonName;
  displayName: string;
  batch: number;
  status: AttendeeStatus;
  organizer: boolean;
  registeredAt: string;
  /** Only with the contact permission. */
  contact?: { email?: string; phone?: string };
  group?: { id: string; reference: string; source: RegistrationSource; contactName: string; email?: string; phone?: string };
  pass?: { issuedAt: string };
  attendance: IAttendanceEntry[];
  pendingDuplicates: number;
}

export interface IDuplicateSide {
  id: string;
  name: string;
  batch: number;
  status: AttendeeStatus;
  reference: string;
  registeredAt: string;
}

export interface IDuplicateRow {
  id: string;
  createdAt: string;
  left: IDuplicateSide;
  right: IDuplicateSide;
}

export interface IStation {
  id: string;
  label: string;
  status: string;
  lead: string | null;
}

export interface ICheckInResponse {
  /** "already": this person was admitted before; arrivedAt and station are that first arrival. */
  outcome: "admitted" | "already";
  attendee: { id: string; name: string; batch: number };
  arrivedAt: string;
  station: string;
}

export interface IWalkInResponse {
  reference: string;
  attendeeId: string;
  status: "active" | "review";
  admitted: boolean;
  arrivedAt?: string;
  note?: string;
}

export interface IArrivalRow {
  id: string;
  attendeeId: string;
  name: string;
  batch: number;
  arrivedAt: string;
  method: string;
  station: string;
  by: string;
  voidedAt?: string;
  reason?: string;
}

export interface IDashboardResponse {
  groups: number;
  active: number;
  review: number;
  cancelled: number;
  present: number;
  duplicates: number;
  bySource: Partial<Record<RegistrationSource, number>>;
  /** Only for staff with the "orders" permission. */
  merch?: IMerchDashboard;
}

export interface ICapturedMail {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  created_at: string;
}

/** GET /attendees/{id} for a batch coordinator: only the name and batch. */
export interface IAttendeeSummaryResponse {
  name: string;
  batch: number;
}
