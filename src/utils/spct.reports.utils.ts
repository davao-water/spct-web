import type { SpctPermission } from "../models/data/spct/spct.staff.response";
import type { IReportFilters, ReportPageSize } from "../models/data/spct/spct.reports.request";
import type { ReportCell, ReportColumnType } from "../models/data/spct/spct.reports.response";
import type { IStatusTone } from "../components/common/status/StatusPill";
import { formatCount } from "./format.utils";

/** The event's zone, until a report tells us its own. */
export const REPORT_ZONE = "Asia/Manila";

export interface IReportDef {
  key: string;
  title: string;
  /** Whole event or whole shift: no batch filter. */
  full?: boolean;
  /** Current state: no day range. */
  current?: boolean;
  /** The column the status filter reads. */
  tag?: string;
}

export interface IReportArea {
  key: string;
  title: string;
  /** Beyond `reports`. */
  needs?: SpctPermission;
  reports: IReportDef[];
}

/**
 * The server's catalog (supabase/functions/_shared/spct/reports.ts), so the switcher and the
 * filters are right before the first answer arrives. The answer's own flags win once it's here.
 */
export const REPORT_AREAS: IReportArea[] = [
  {
    key: "executive",
    title: "Executive summary",
    reports: [
      { key: "batch-participation", title: "Batch participation" },
      { key: "registration-trend", title: "Registration trend" },
      { key: "arrival-trend", title: "Arrival trend" },
    ],
  },
  {
    key: "registration",
    title: "Registration",
    reports: [
      { key: "master-list", title: "Master list", tag: "source" },
      { key: "classmates", title: "Classmates", tag: "source" },
      { key: "cancellations-merges", title: "Cancellations & merges", tag: "status" },
      { key: "possible-duplicates", title: "Possible duplicates", tag: "status" },
    ],
  },
  {
    key: "attendance",
    title: "Attendance",
    reports: [
      { key: "check-in-register", title: "Check-in register", tag: "station" },
      { key: "hourly-arrivals", title: "Hourly arrivals" },
      { key: "by-station", title: "By station" },
      { key: "not-checked-in", title: "Not checked in", tag: "source" },
    ],
  },
  {
    key: "merchandise",
    title: "Merchandise",
    reports: [
      { key: "order-register", title: "Order register", tag: "status" },
      { key: "items-sizes", title: "Items & sizes" },
      { key: "bundle-components", title: "Bundle components" },
      { key: "pending-pickup", title: "Pending pickup", tag: "status" },
    ],
  },
  {
    key: "collections",
    title: "Collections",
    reports: [
      { key: "payment-register", title: "Payment register", tag: "method" },
      { key: "daily-totals", title: "Daily totals" },
      { key: "cashiers", title: "Cashiers" },
      { key: "outstanding-orders", title: "Outstanding orders" },
      { key: "reversals", title: "Reversals" },
      { key: "cash-counts", title: "Cash counts", full: true },
    ],
  },
  {
    key: "inventory",
    title: "Inventory",
    reports: [
      { key: "stock-balances", title: "Stock balances", full: true, current: true },
      { key: "low-stock", title: "Low stock", full: true, current: true },
    ],
  },
  {
    key: "raffle",
    title: "Raffle",
    reports: [
      { key: "awards", title: "Awards", tag: "status" },
      { key: "unclaimed-prizes", title: "Unclaimed prizes" },
      { key: "prizes-sponsors", title: "Prizes & sponsors" },
      { key: "redraw-history", title: "Redraw history" },
    ],
  },
  {
    key: "administration",
    title: "Administration",
    needs: "logs",
    reports: [
      { key: "activity-log", title: "Activity log", full: true },
      { key: "login-history", title: "Login history", full: true },
      { key: "corrections", title: "Corrections", full: true },
    ],
  },
];

export const findReport = (key: string | null | undefined) => {
  for (const area of REPORT_AREAS) {
    const report = area.reports.find((r) => r.key === key);
    if (report) return { area, report };
  }
  return undefined;
};

/** Areas the signed-in staff member may open: every report needs `reports`, administration also `logs`. */
export const allowedAreas = (can: (p: SpctPermission) => boolean) =>
  can("reports") ? REPORT_AREAS.filter((a) => !a.needs || can(a.needs)) : [];

// ─── Cells ───────────────────────────────────────────────────────────────────

const clock = (zone: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });

/** "2027-05-16 15:04:05" in the event's zone, as the server writes a time. */
export const zonedTime = (iso: string, zone = REPORT_ZONE) => {
  const parts = clock(zone).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
};

/**
 * How a cell reads in the export file and to the server's search: the server's `cellText`, kept
 * the same so what staff search for is what they see.
 */
export const reportCellText = (value: ReportCell | undefined, type: ReportColumnType, zone = REPORT_ZONE): string => {
  if (value === null || value === undefined) return "";
  if (type === "money") return (Number(value) / 100).toFixed(2);
  if (type === "pct") return `${value}%`;
  if (type === "time") return zonedTime(String(value), zone);
  return String(value);
};

const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Centavos as "₱1,500.00": a report always shows the centavos, so columns line up. */
export const formatReportMoney = (centavos: number) => pesos.format(centavos / 100);

/** How a cell reads on screen: pesos with centavos, grouped counts, times in the event's zone. */
export const formatReportCell = (value: ReportCell | undefined, type: ReportColumnType, zone = REPORT_ZONE): string => {
  if (value === null || value === undefined || value === "") return type === "pct" ? "—" : "";
  if (type === "money") return formatReportMoney(Number(value));
  if (type === "int" && typeof value === "number") return formatCount(value);
  return reportCellText(value, type, zone);
};

export const isNumericColumn = (type: ReportColumnType) => type === "int" || type === "money" || type === "pct";

/** Batch years read as years ("2002", not "2,002"). */
export const columnType = (key: string, type: ReportColumnType): ReportColumnType => (key === "batch" && type === "int" ? "text" : type);

/** A status word from a report as a pill tone; anything unknown stays neutral. */
const TONES: Record<string, IStatusTone> = {
  Active: "success",
  Paid: "success",
  Claimed: "success",
  "Ready for pickup": "brand",
  "Partly claimed": "warning",
  "Waiting for review": "warning",
  Unpaid: "warning",
  Unclaimed: "warning",
  Cancelled: "neutral",
  Merged: "neutral",
};
export const statusTone = (value: string): IStatusTone => TONES[value] ?? "neutral";

// ─── Filters in the address ─────────────────────────────────────────────────

export interface IReportQuery extends IReportFilters {
  area: string;
  report: string;
  page: number;
  pageSize: ReportPageSize;
}

const SIZES: ReportPageSize[] = [10, 20, 50, 100];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The screen's state from the address (`?area=collections&report=daily-totals&from=…`), so a
 * report can be linked. An area or report the staff member can't open falls back to the first one
 * they can; filters that don't apply to the report are dropped.
 */
export const readReportQuery = (params: URLSearchParams, areas: IReportArea[]): IReportQuery | undefined => {
  if (!areas.length) return undefined;
  const asked = findReport(params.get("report"));
  const area = areas.find((a) => a.key === (asked?.area.key ?? params.get("area"))) ?? areas[0];
  const def = area.reports.find((r) => r.key === asked?.report.key) ?? area.reports[0];
  // Not trimmed: the search box reads from here, and a space typed between words must stay.
  const text = (k: string) => {
    const v = params.get(k);
    return v?.trim() ? v.slice(0, 100) : undefined;
  };
  const day = (k: string) => {
    const v = params.get(k);
    return v && DAY.test(v) ? v : undefined;
  };
  let from = def.current ? undefined : day("from");
  let through = def.current ? undefined : day("through");
  if (from && through && from > through) [from, through] = [through, from];
  const batch = Number(params.get("batch"));
  const size = Number(params.get("pageSize")) as ReportPageSize;
  const direction = params.get("direction");
  const sort = text("sort");
  return {
    area: area.key,
    report: def.key,
    from,
    through,
    batch: !def.full && Number.isInteger(batch) && batch > 0 ? batch : undefined,
    q: text("q"),
    status: text("status"),
    sort,
    direction: sort ? (direction === "desc" ? "desc" : "asc") : undefined,
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
    pageSize: SIZES.includes(size) ? size : 20,
  };
};

/** The address for a screen state; defaults are left out so links stay short. */
export const writeReportQuery = (q: IReportQuery): URLSearchParams => {
  const out = new URLSearchParams({ area: q.area, report: q.report });
  for (const k of ["from", "through", "batch", "q", "status", "sort", "direction"] as const) {
    const v = q[k];
    if (v !== undefined && v !== "") out.set(k, String(v));
  }
  if (q.page > 1) out.set("page", String(q.page));
  if (q.pageSize !== 20) out.set("pageSize", String(q.pageSize));
  return out;
};

/** The filters the API takes, without the screen's own state. */
export const reportFilters = (q: IReportQuery): IReportFilters => {
  const out: IReportFilters = {};
  for (const k of ["from", "through", "batch", "q", "status", "sort", "direction"] as const) {
    const v = typeof q[k] === "string" ? (q[k] as string).trim() : q[k];
    if (v !== undefined && v !== "") (out as Record<string, unknown>)[k] = v;
  }
  return out;
};

/**
 * The filters in words, as the export file's header line puts them:
 * "Payment date · 2027-05-15 to 2027-05-16 (Asia/Manila) / Batch 2002 / Status Cash".
 */
export const describeFilters = (
  meta: { basis: string; full: boolean; current: boolean; zone: string },
  f: IReportFilters,
) =>
  [
    `${meta.basis} · ${meta.current ? "Current" : `${f.from ?? "Start"} to ${f.through ?? "now"} (${meta.zone})`}`,
    meta.full || !f.batch ? "All batches" : `Batch ${f.batch}`,
    f.status ? `Status ${f.status}` : "",
    f.q ? `Search “${f.q}”` : "",
  ]
    .filter(Boolean)
    .join(" / ");

// ─── Export ──────────────────────────────────────────────────────────────────

/** How long a made file can be downloaded (the server's EXPORT_TTL_MS). */
export const EXPORT_TTL_MINUTES = 15;

/** Saves text as a file through a temporary link. A BOM first, so Excel reads ₱ and · as UTF-8. */
export const saveTextFile = (filename: string, content: string, contentType = "text/csv; charset=utf-8") => {
  const body = content.startsWith("\uFEFF") ? content : `\uFEFF${content}`;
  const url = URL.createObjectURL(new Blob([body], { type: contentType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download after click() returns; give them time before letting go.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
