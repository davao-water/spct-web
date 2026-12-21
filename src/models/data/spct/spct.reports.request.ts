/**
 * A report's filters, as the API reads them. Days are whole Manila days (YYYY-MM-DD), both ends
 * included; the server ignores the batch on whole-event reports and the days on current ones.
 */
export interface IReportFilters {
  from?: string;
  through?: string;
  batch?: number;
  /** Matches any column as it reads on screen and in the file. */
  q?: string;
  /** One of the report's `tags` (the values of its tag column). */
  status?: string;
  /** A column key. */
  sort?: string;
  direction?: "asc" | "desc";
}

export type ReportPageSize = 10 | 20 | 50 | 100;

/** GET reports/{report}. `summary: 0` leaves the area's cards and charts out. */
export interface IReportRequest extends IReportFilters {
  page: number;
  pageSize: ReportPageSize;
  summary?: 0;
}

/** POST exports/{report}: the filters only (the server refuses any other field). */
export type IExportRequest = IReportFilters;
