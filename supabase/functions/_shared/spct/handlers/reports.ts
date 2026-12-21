import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, notFound } from "../errors.ts";
import { loadEvent, type EventRow } from "../event.ts";
import { once } from "../idempotency.ts";
import { paging, isDay } from "../paging.ts";
import { cipherContext } from "../people.ts";
import { REPORT_KEYS, reportNeeds, runReport, toCsv, type Filters, type ReportKey, type ReportResult, type Row } from "../reports.ts";
import { permissionsOf, requirePermission, requireStaff, type Permission, type StaffContext } from "../staff.ts";
import { Fields, isUuid, object } from "../validate.ts";
import { result, type Handler } from "./types.ts";

/** How long a rendered file stays downloadable. */
export const EXPORT_TTL_MS = 15 * 60 * 1000;
const FILTER_KEYS = ["from", "through", "batch", "q", "status", "sort", "direction"];

function reportKey(value: string): ReportKey {
  if (!(REPORT_KEYS as string[]).includes(value)) throw notFound("That report doesn’t exist.");
  return value as ReportKey;
}

/** The permissions a report needs: `reports`, and `logs` for the administration reports. */
export function reportPermissions(key: ReportKey): Permission[] {
  const extra = reportNeeds(key);
  return extra ? ["reports", extra] : ["reports"];
}

function requireReport(staff: StaffContext, key: ReportKey) {
  for (const p of reportPermissions(key)) requirePermission(staff, p);
}

/** Reads the filters from a query string or an export request; refuses inverted dates and unknown years. */
export function readFilters(src: Record<string, unknown>, event: EventRow): Filters {
  const f = new Fields();
  const out: Filters = {};
  const day = (k: "from" | "through") => {
    const v = src[k];
    if (v === undefined || v === null || v === "") return;
    if (!isDay(v)) f.add(k, "Use a date like 2027-05-16.");
    else out[k] = v;
  };
  day("from");
  day("through");
  if (out.from && out.through && out.from > out.through) f.add("through", "Choose a day on or after the first day.");
  const batch = src.batch;
  if (batch !== undefined && batch !== null && batch !== "") {
    const n = typeof batch === "number" ? batch : Number(batch);
    if (!Number.isInteger(n) || n < event.min_batch || n > event.max_batch) f.add("batch", `Choose a year from ${event.min_batch} to ${event.max_batch}.`);
    else out.batch = n;
  }
  for (const k of ["q", "status", "sort"] as const) {
    const v = src[k];
    if (v === undefined || v === null || v === "") continue;
    if (typeof v !== "string" || v.length > 100) f.add(k, "Keep it under 100 characters.");
    else out[k] = v.trim();
  }
  const dir = src.direction;
  if (dir !== undefined && dir !== null && dir !== "") {
    if (dir !== "asc" && dir !== "desc") f.add("direction", "Use asc or desc.");
    else out.direction = dir;
  }
  f.throwIfAny();
  return out;
}

const withId = (r: Row) => {
  const { _id, ...rest } = r;
  return { id: String(_id), ...rest };
};

interface Card {
  label: string;
  value: number;
  type: "int" | "money";
  report: ReportKey;
  status?: string;
  hint: string;
}
interface Chart {
  title: string;
  report: ReportKey;
  /** What choosing a bar filters by. */
  filter: "batch" | "status" | "day" | "hour";
  items: Array<{ label: string; value: number; key: string }>;
}

const count = (r: ReportResult) => r.rows.length;
const sum = (r: ReportResult, k: string) => r.rows.reduce((t, row) => t + Number(row[k] ?? 0), 0);

/** v29's cards and bar lists for an area, over the same filters (search and status aside). */
async function areaSummary(scope: Scope, event: EventRow, area: string, filters: Filters): Promise<{ cards: Card[]; charts: Chart[] }> {
  const base: Filters = { from: filters.from, through: filters.through, batch: filters.batch };
  const run = (key: ReportKey) => runReport(scope, event, key, base);
  // One after another: they share the request's single database connection.
  const runAll = async (keys: ReportKey[]) => {
    const out: ReportResult[] = [];
    for (const k of keys) out.push(await run(k));
    return out;
  };
  const card = (label: string, value: number, report: ReportKey, hint: string, type: "int" | "money" = "int", status?: string): Card =>
    ({ label, value, type, report, hint, ...(status ? { status } : {}) });
  switch (area) {
    case "executive": {
      const [list, arrived, paid, owed, batches, trend, hourly] = await runAll(["master-list", "check-in-register", "payment-register", "outstanding-orders", "batch-participation", "registration-trend", "arrival-trend"]);
      const sources = new Map<string, number>();
      for (const r of list.rows) sources.set(String(r.source), (sources.get(String(r.source)) ?? 0) + 1);
      return {
        cards: [
          card("Registered", count(list), "master-list", "By registration date"),
          card("Checked in", count(arrived), "check-in-register", "By arrival date"),
          card("Collected", sum(paid, "amount"), "payment-register", "By payment date", "money"),
          card("Outstanding", sum(owed, "amount"), "outstanding-orders", "By order date", "money"),
        ],
        charts: [
          {
            title: "Leading batches · checked in", report: "master-list", filter: "batch",
            items: batches.rows.filter((r) => Number(r.checkedIn) > 0).slice(0, 5).map((r) => ({ label: `Batch ${r.batch}`, value: Number(r.checkedIn), key: String(r.batch) })),
          },
          {
            title: "Registration sources", report: "master-list", filter: "status",
            items: ["Online", "Walk-in", "Admin"].map((s) => ({ label: s, value: sources.get(s) ?? 0, key: s })),
          },
          {
            title: "Daily registrations · latest 7 days with entries", report: "master-list", filter: "day",
            items: trend.rows.slice(-7).map((r) => ({ label: String(r.day), value: Number(r.registered), key: String(r.day) })),
          },
          {
            title: "Hourly arrivals · latest 7 hours with entries", report: "check-in-register", filter: "hour",
            items: hourly.rows.slice(-7).map((r) => ({ label: String(r.hour), value: Number(r.checkIns), key: String(r.hour) })),
          },
        ],
      };
    }
    case "registration": {
      const keys: ReportKey[] = ["master-list", "classmates", "cancellations-merges", "possible-duplicates"];
      const results = await runAll(keys);
      const labels = ["Master list", "Classmates", "Cancellations & merges", "Possible duplicates"];
      return { cards: results.map((r, i) => card(labels[i], count(r), keys[i], "Registration records")), charts: [] };
    }
    case "attendance": {
      const [arrived, absent, stations, hourly] = await runAll(["check-in-register", "not-checked-in", "by-station", "arrival-trend"]);
      return {
        cards: [
          card("Checked in", count(arrived), "check-in-register", "Arrivals in period"),
          card("Not checked in", count(absent), "not-checked-in", "By registration date"),
          card("Stations", count(stations), "by-station", "With arrivals"),
          card("Peak arrivals", Math.max(0, ...hourly.rows.map((r) => Number(r.checkIns))), "hourly-arrivals", "In a single hour"),
        ],
        charts: [],
      };
    }
    case "merchandise": {
      const [all, items, pending, owed] = await runAll(["order-register", "items-sizes", "pending-pickup", "outstanding-orders"]);
      return {
        cards: [
          card("Active orders", all.rows.filter((r) => r.status !== "Cancelled").length, "order-register", "Excludes cancellations"),
          card("Units ordered", sum(items, "ordered"), "items-sizes", "Bundles count as one"),
          card("Pending pickup", count(pending), "pending-pickup", "Paid orders"),
          card("Unpaid", count(owed), "outstanding-orders", "Outstanding orders"),
        ],
        charts: [],
      };
    }
    case "collections": {
      const [paid, owed] = await runAll(["payment-register", "outstanding-orders"]);
      const cash = paid.rows.filter((r) => r.method === "Cash");
      return {
        cards: [
          card("Net collected", sum(paid, "amount"), "payment-register", "Payments that stand", "money"),
          card("Cash", cash.reduce((t, r) => t + Number(r.amount), 0), "payment-register", "Cash payments", "money", "Cash"),
          card("Outstanding", sum(owed, "amount"), "outstanding-orders", "By order date", "money"),
          card("Cashiers", new Set(paid.rows.map((r) => r.cashier)).size, "cashiers", "With collections"),
        ],
        charts: [],
      };
    }
    case "inventory": {
      const stock = await run("stock-balances");
      return {
        cards: [
          card("On hand", sum(stock, "onHand"), "stock-balances", "Individual stock units"),
          card("Reserved", sum(stock, "reserved"), "stock-balances", "Held for orders"),
          card("Released", sum(stock, "released"), "stock-balances", "Handed over"),
          card("Available", sum(stock, "available"), "low-stock", "Free to reserve"),
        ],
        charts: [],
      };
    }
    case "raffle": {
      const [winners, unclaimed, redraws] = await runAll(["awards", "unclaimed-prizes", "redraw-history"]);
      return {
        cards: [
          card("Winners", count(winners), "awards", "Excludes redrawn results"),
          card("Unclaimed", count(unclaimed), "unclaimed-prizes", "Awaiting pickup"),
          card("Claimed", count(winners) - count(unclaimed), "awards", "Released prizes", "int", "Claimed"),
          card("Redrawn", count(redraws), "redraw-history", "Replaced selections"),
        ],
        charts: [],
      };
    }
    default:
      return { cards: [], charts: [] };
  }
}

/** GET /reports/{report}: one page of the report, with its columns, totals over every filtered row, and the area's cards. */
export const report: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  const key = reportKey(req.params.report);
  requireReport(staff, key);
  const event = await loadEvent(scope);
  const filters = readFilters(Object.fromEntries(req.query), event);
  const r = await runReport(scope, event, key, filters);
  const { page, pageSize, offset } = paging(req.query);
  const summary = req.query.get("summary") === "0" ? { cards: [], charts: [] } : await areaSummary(scope, event, r.area, filters);
  return {
    status: 200,
    body: {
      items: r.rows.slice(offset, offset + pageSize).map(withId),
      total: r.rows.length,
      page,
      pageSize,
      report: {
        key, area: r.area, areaTitle: r.areaTitle, title: r.title, basis: r.basis, note: r.note, full: r.full, current: r.current,
        columns: r.columns, totals: r.totals, tags: r.tags, filters: r.filters, zone: event.zone, ...summary,
      },
    },
  };
};

/** POST /exports/{report}: queues the file. The worker renders it outside this request. */
export const requestExport: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  const key = reportKey(req.params.report);
  requireReport(staff, key);
  const event = await loadEvent(scope);
  const f = new Fields();
  const o = object(req.body ?? {}, "", FILTER_KEYS, f);
  f.throwIfAny();
  const filters = readFilters(o, event);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body ?? null, async () => {
    const id = crypto.randomUUID();
    const now = ctx.now().toISOString();
    await scope.tx.query(
      `insert into spct_private.exports (event_id, id, report, filters, format, staff_id, state, created_at)
       values ($1, $2, $3, $4, 'csv', $5, 'queued', $6)`,
      [scope.eventId, id, key, JSON.stringify(filters), staff.staffId, now],
    );
    await scope.tx.query(
      `insert into spct_private.outbox (event_id, id, topic, dedupe_key, payload, available_at)
       values ($1, $2, 'export.render', $3, $4, $5)`,
      [scope.eventId, crypto.randomUUID(), `export:${id}`, JSON.stringify({ exportId: id }), now],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "export.requested", targetType: "export", targetId: id, details: { report: key, filters } });
    return { status: 200, body: result({ report: key }, { id, status: "queued" }) };
  });
};

interface ExportRow {
  id: string; report: ReportKey; staff_id: string; state: string; row_count: number | null; filename: string | null; error: string | null;
  file_cipher: string | null; created_at: string; ready_at: string | null; expires_at: string | null;
}

/** An export is its requester's: anyone else gets 404, like any record outside their reach. */
async function ownExport(scope: Scope, staff: StaffContext, id: string): Promise<ExportRow> {
  if (!isUuid(id)) throw notFound();
  const row = await one<ExportRow>(
    scope.tx,
    `select id, report, staff_id, state, row_count, filename, error, file_cipher, created_at, ready_at, expires_at
     from spct_private.exports where id = $1`,
    [id],
  );
  if (!row || row.staff_id !== staff.staffId) throw notFound();
  return row;
}

const exportState = (row: ExportRow, now: Date) =>
  row.state === "ready" && row.expires_at && Date.parse(row.expires_at) <= now.getTime() ? "expired" : row.state;

/** GET /exports/{id}: whether the file is ready. */
export const exportStatus: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "reports");
  const row = await ownExport(scope, staff, req.params.id);
  const state = exportState(row, ctx.now());
  return {
    status: 200,
    body: result(
      {
        report: row.report,
        rows: row.row_count ?? undefined,
        filename: row.filename ?? undefined,
        error: row.error ?? undefined,
        requestedAt: new Date(row.created_at).toISOString(),
        readyAt: row.ready_at ? new Date(row.ready_at).toISOString() : undefined,
        expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : undefined,
      },
      { id: row.id, status: state },
    ),
  };
};

/**
 * GET /exports/{id}/file (extension): the file itself. Permission is checked again here, so access
 * removed after the file was made still stops the download; an expired file is gone.
 */
export const downloadExport: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "reports");
  const row = await ownExport(scope, staff, req.params.id);
  requireReport(staff, row.report);
  const state = exportState(row, ctx.now());
  if (state === "expired") throw new ApiError(410, "expired", "This file has expired. Export the report again.");
  if (state !== "ready" || !row.file_cipher) throw conflict(`export_${state}`, state === "queued" ? "The file isn’t ready yet." : "This export didn’t produce a file.");
  const content = await ctx.cfg.cipher.decrypt(row.file_cipher, cipherContext(scope.eventId, "exports", row.id, "file"));
  await audit(scope, ctx, { staffId: staff.staffId, action: "export.downloaded", targetType: "export", targetId: row.id, details: { report: row.report, rows: row.row_count } });
  return { status: 200, body: result({ filename: row.filename, contentType: "text/csv; charset=utf-8", content }, { id: row.id, status: "downloaded" }) };
};

/** GET /audit: the activity log, filtered and paged like a report. */
export const listAudit: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "logs");
  const event = await loadEvent(scope);
  const filters = readFilters(Object.fromEntries(req.query), event);
  const r = await runReport(scope, event, "activity-log", filters);
  const { page, pageSize, offset } = paging(req.query);
  return { status: 200, body: { items: r.rows.slice(offset, offset + pageSize).map(withId), total: r.rows.length, page, pageSize } };
};

/**
 * Worker: renders one queued export. The requester's permission is checked again first (access
 * removed while the file waited means no file), the report runs with the stored filters and no
 * paging, and the file is kept encrypted until it expires.
 */
export async function renderExport(scope: Scope, deps: { cipher: { encrypt(p: string, c: string): Promise<string> }; now: Date }, exportId: string) {
  const row = await one<{ id: string; report: ReportKey; filters: Filters; staff_id: string; state: string }>(
    scope.tx,
    "select id, report, filters, staff_id, state from spct_private.exports where id = $1 for update",
    [exportId],
  );
  if (!row || row.state !== "queued") return "skipped";
  const perms = await permissionsOf(scope, row.staff_id);
  if (!reportPermissions(row.report).every((p) => perms?.permissions.has(p))) {
    await scope.tx.query("update spct_private.exports set state = 'refused', error = $2 where id = $1", [row.id, "Access was removed before the file was made."]);
    return "refused";
  }
  const event = await loadEvent(scope);
  const r = await runReport(scope, event, row.report, row.filters);
  const csv = toCsv(r, { event, operator: perms!.name, generatedAt: deps.now });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: event.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(deps.now);
  const filename = `SPCT-${r.areaTitle}-${r.title}-${day}.csv`.replace(/[^A-Za-z0-9.-]+/g, "-");
  await scope.tx.query(
    `update spct_private.exports set state = 'ready', row_count = $2, filename = $3, file_cipher = $4, ready_at = $5, expires_at = $6 where id = $1`,
    [row.id, r.rows.length, filename, await deps.cipher.encrypt(csv, cipherContext(scope.eventId, "exports", row.id, "file")), deps.now.toISOString(),
      new Date(deps.now.getTime() + EXPORT_TTL_MS).toISOString()],
  );
  return "ready";
}

/** Worker: drops expired files (the row stays as evidence of the request). */
export async function expireExports(scope: Scope, now: Date) {
  const rows = await scope.tx.query<{ id: string }>(
    "update spct_private.exports set state = 'expired', file_cipher = null where state = 'ready' and expires_at <= $1 returning id",
    [now.toISOString()],
  );
  return rows.length;
}
