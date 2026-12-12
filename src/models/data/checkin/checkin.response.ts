export interface ICheckInCount {
  checkedIn: number;
  expected: number;
}

/** qr_scan at a gate; staff finding someone by name; or letting them in despite a problem. */
export type ICheckInMethod = "qr_scan" | "manual_search" | "override";

export interface ICheckInDeviceResponse {
  id: string;
  name: string;
  staffName?: string;
  staffRole?: string;
  status: "online" | "offline" | "retired";
  checkIns: number;
  /** Check-ins the device holds that the server hasn't received yet. */
  unsynced: number;
  lastSeenAt?: string;
}

/** One alumnus on the Live monitor's latest list. */
export interface ICheckInEntryResponse {
  registrantId: string;
  fullName: string;
  batch: number;
  gate: string;
  checkedInAt: string;
  guestsIn: number;
}

/** A check-in that didn't come from a clean QR scan. */
export interface ICheckInExceptionResponse {
  id: string;
  name: string;
  /** Set when the person is a guest: whose guest. */
  guestOf?: string;
  method: Exclude<ICheckInMethod, "qr_scan">;
  reason: string;
  by?: string;
  checkedInAt: string;
}

export interface ICheckInMonitorResponse {
  gatesOpen: boolean;
  alumni: ICheckInCount;
  guests: ICheckInCount;
  devices: ICheckInDeviceResponse[];
  latest: ICheckInEntryResponse[];
  exceptions: ICheckInExceptionResponse[];
  syncedAt: string;
}

export interface ICheckInGuestResponse {
  id: string;
  name: string;
  checkedInAt?: string;
}

/** Someone staff are about to check in, with their party. */
export interface ICheckInAttendeeResponse {
  registrantId: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  registration: "pending" | "confirmed" | "cancelled";
  paymentVerified: boolean;
  checkedInAt?: string;
  gate?: string;
  by?: string;
  guests: ICheckInGuestResponse[];
}

export interface IAttendanceRowResponse {
  registrantId: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  guestsIn: number;
  guestsTotal: number;
  paymentVerified: boolean;
  /** The rest are set once the alumnus is checked in. */
  checkedInAt?: string;
  gate?: string;
  by?: string;
  method?: ICheckInMethod;
}

export interface IAttendanceBatchResponse {
  batch: number;
  registered: number;
  checkedIn: number;
}

export interface IAttendanceListResponse {
  items: IAttendanceRowResponse[];
  /** Rows matching every filter but the page. */
  total: number;
  page: number;
  pageSize: number;
  alumni: ICheckInCount;
  /** Gate names for the filter; staff-desk check-ins are "Desk". */
  gates: string[];
  batches: IAttendanceBatchResponse[];
}
