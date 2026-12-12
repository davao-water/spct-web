/** A report for one event, optionally limited to a date range (inclusive). */
export interface IReportRequest {
  eventId: string;
  /** "2027-08-01"; empty for the whole event. */
  from?: string;
  to?: string;
}

export type IExportKind = "registrants" | "guests" | "payments" | "attendance" | "raffle_winners" | "shirts_meals";

export interface IExportRequest {
  eventId: string;
  kind: IExportKind;
}
