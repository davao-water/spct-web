import type { ISpctPage } from "./spct.common.model";
import type { IReportFilters } from "./spct.reports.request";

/** money is integer centavos; time an ISO instant; day "2027-05-16"; hour "2027-05-16 15:00" (Manila); pct a number. */
export type ReportColumnType = "text" | "int" | "money" | "time" | "day" | "hour" | "pct";

export interface IReportColumn {
  key: string;
  label: string;
  type: ReportColumnType;
}

export type ReportCell = string | number | null;

/** One row: `id` plus a value per column key (keys may hold a colon, such as "station:Main gate"). */
export type IReportRow = { id: string } & Record<string, ReportCell>;

/** A summary card; choosing it opens `report`, filtered by `status` when given. */
export interface IReportCard {
  label: string;
  value: number;
  type: "int" | "money";
  report: string;
  status?: string;
  hint: string;
}

/** A bar list; choosing a bar opens `report` filtered by the bar's key. */
export interface IReportChart {
  title: string;
  report: string;
  filter: "batch" | "status" | "day" | "hour";
  items: Array<{ label: string; value: number; key: string }>;
}

export interface IReportMeta {
  key: string;
  area: string;
  areaTitle: string;
  title: string;
  /** Which date the day range applies to ("Payment date"). */
  basis: string;
  note?: string;
  /** Whole event: no batch filter. */
  full: boolean;
  /** Current state: no day range. */
  current: boolean;
  columns: IReportColumn[];
  /** Sums of the money columns over every filtered row, not just this page. */
  totals: Record<string, number>;
  /** Values the status filter accepts. */
  tags: string[];
  /** The filters as the server applied them. */
  filters: IReportFilters;
  zone: string;
  /** Empty when asked with `summary=0`, and for areas without a summary. */
  cards: IReportCard[];
  charts: IReportChart[];
}

export type IReportPage = ISpctPage<IReportRow> & { report: IReportMeta };

export type ExportState = "queued" | "ready" | "failed" | "refused" | "expired";

/** GET exports/{id}: the Result's data, with its id and state. */
export interface IExportStatus {
  id: string;
  status: ExportState;
  report: string;
  rows?: number;
  filename?: string;
  error?: string;
  requestedAt: string;
  readyAt?: string;
  expiresAt?: string;
}

/** GET exports/{id}/file. */
export interface IExportFile {
  filename: string;
  contentType: string;
  content: string;
}
