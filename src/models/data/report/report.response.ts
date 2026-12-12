import type { IExportKind } from "./report.request";

export interface ICountRow {
  label: string;
  count: number;
}

export interface IRegistrationReportResponse {
  registrations: number;
  confirmed: number;
  cancelled: number;
  duplicatesResolved: number;
  /** New registrations per week, oldest first; `weekStart` is a date ("2027-08-01"). */
  perWeek: { weekStart: string; count: number }[];
  byType: ICountRow[];
  /** Busiest batches first. */
  byBatch: { batch: number; count: number }[];
}

export interface IPaymentReportResponse {
  /** Verified (and waived at zero) payments only. */
  collected: number;
  pending: { count: number; declared: number };
  rejected: number;
  averagePerRegistration: number;
  byMethod: { method: string; label: string; amount: number }[];
  byStatus: { status: string; label: string; count: number; amount: number }[];
}

export interface IAttendanceReportResponse {
  /** The event day (ISO date or time), for the subtitle. */
  eventDate: string;
  checkedIn: number;
  registered: number;
  guestsIn: number;
  guestsRegistered: number;
  /** The busiest hour (0–23) and its check-ins; absent before anyone checks in. */
  peak?: { hour: number; count: number };
  overrides: number;
  perHour: { hour: number; count: number }[];
  byGate: { gate: string; count: number }[];
}

export type IDrawStatus = "awaiting" | "confirmed" | "redrawn";

export interface IRaffleReportRow {
  drawNo: number;
  prize: string;
  winner: string;
  batch?: number;
  drawnAt: string;
  pool: number;
  status: IDrawStatus;
  redrawReason?: string;
}

export interface IRaffleReportResponse {
  draws: number;
  /** All prize units for the event: "7 of 20". */
  prizes: number;
  confirmed: number;
  redrawn: number;
  operatorName?: string;
  rows: IRaffleReportRow[];
}

export interface IExportHistoryItem {
  kind: IExportKind;
  lastExportedAt?: string;
  lastExportedBy?: string;
}

/** One export's rows, ready for CSV: the header row, then the data rows. */
export interface IExportResponse {
  fileName: string;
  columns: string[];
  rows: (string | number | null)[][];
}
