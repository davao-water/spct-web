import type { AttendeeStatus, ISpctResult } from "./spct.common.model";

/** The name fields the API compares, by the keys it was sent. */
export type CorrectedField = "first" | "last" | "middle" | "maiden" | "suffix" | "city";

/** PATCH /attendees/{id}. `reviews`: how many other registrations the corrected name now matches. */
export type ICorrectNameResponse = ISpctResult<{ changed: CorrectedField[]; reviews: number }> & {
  id: string;
  version: number;
  status: AttendeeStatus;
};

/** POST /attendees/{id}/cancel. */
export type ICancelAttendeeResponse = ISpctResult<{ status: "cancelled" }> & { id: string; version: number; status: "cancelled" };

/**
 * POST /attendees/{id}/restore. "active" comes with a new pass; "review" means the name matches
 * someone still registered, so it waits in Duplicates without one.
 */
export type IRestoreAttendeeResponse = ISpctResult<{ status: "active" | "review"; pass: boolean }> & {
  id: string;
  version: number;
  status: "active" | "review";
};
