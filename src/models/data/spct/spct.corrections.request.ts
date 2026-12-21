/**
 * PATCH /attendees/{id}: the whole name, as the person should appear. A part left out is cleared,
 * so send every part that should stay. Only these keys: the API refuses any other.
 */
export interface ICorrectNameRequest {
  first: string;
  last: string;
  middle?: string;
  maiden?: string;
  suffix?: string;
  city?: string;
}

/** POST /attendees/{id}/cancel and /restore: why, for the audit log (at most 500 characters). */
export interface ICorrectionReasonRequest {
  reason: string;
}
