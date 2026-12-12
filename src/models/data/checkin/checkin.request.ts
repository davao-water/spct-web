export type IAttendanceStatusFilter = "checked_in" | "not_checked_in" | "all";

export interface IAttendanceListRequest {
  eventId: string;
  search?: string;
  status: IAttendanceStatusFilter;
  gate?: string;
  batch?: number;
  page: number;
  pageSize: number;
}

/** A name, registration number or the code on a QR pass. */
export interface ICheckInLookupRequest {
  eventId: string;
  query: string;
}

export interface ICheckInAttendeeRequest {
  eventId: string;
  registrantId: string;
}

/** Checks the alumnus in (if they aren't yet) along with the chosen guests. */
export interface ICheckInRequest {
  eventId: string;
  registrantId: string;
  guestIds: string[];
  /** Found by their pass code rather than by name. */
  byCode: boolean;
  /** Required when the payment isn't verified: the check-in is then an override. */
  reason?: string;
}

/** Without a guest, undoes the whole party's check-in. */
export interface ICheckInUndoRequest {
  registrantId: string;
  guestId?: string;
}

export interface IGatesRequest {
  eventId: string;
  open: boolean;
}
