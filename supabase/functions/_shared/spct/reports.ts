import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { lowStock, type EventRow } from "./event.ts";
import { displayName } from "./people.ts";
import type { Permission } from "./staff.ts";

/**
 * The 30 reports (Access-and-reports.md), with v29's columns. Every report reads one authorized
 * query: scope, filter and aggregate first; the screen pages the result and an export takes all of
 * it. Dates are whole Manila days, both ends included, as a half-open timestamp range.
 */
export const REPORTS = [
  ["executive", "Executive summary", "batch-participation", "Batch participation"],
  ["executive", "Executive summary", "registration-trend", "Registration trend"],
  ["executive", "Executive summary", "arrival-trend", "Arrival trend"],
  ["registration", "Registration", "master-list", "Master list"],
  ["registration", "Registration", "classmates", "Classmates"],
  ["registration", "Registration", "cancellations-merges", "Cancellations & merges"],
  ["registration", "Registration", "possible-duplicates", "Possible duplicates"],
  ["attendance", "Attendance", "check-in-register", "Check-in register"],
  ["attendance", "Attendance", "hourly-arrivals", "Hourly arrivals"],
  ["attendance", "Attendance", "by-station", "By station"],
  ["attendance", "Attendance", "not-checked-in", "Not checked in"],
  ["merchandise", "Merchandise", "order-register", "Order register"],
  ["merchandise", "Merchandise", "items-sizes", "Items & sizes"],
  ["merchandise", "Merchandise", "bundle-components", "Bundle components"],
  ["merchandise", "Merchandise", "pending-pickup", "Pending pickup"],
  ["collections", "Collections", "payment-register", "Payment register"],
  ["collections", "Collections", "daily-totals", "Daily totals"],
  ["collections", "Collections", "cashiers", "Cashiers"],
  ["collections", "Collections", "outstanding-orders", "Outstanding orders"],
  ["collections", "Collections", "reversals", "Reversals"],
  ["collections", "Collections", "cash-counts", "Cash counts"],
  ["inventory", "Inventory", "stock-balances", "Stock balances"],
  ["inventory", "Inventory", "low-stock", "Low stock"],
  ["raffle", "Raffle", "awards", "Awards"],
  ["raffle", "Raffle", "unclaimed-prizes", "Unclaimed prizes"],
  ["raffle", "Raffle", "prizes-sponsors", "Prizes & sponsors"],
  ["raffle", "Raffle", "redraw-history", "Redraw history"],
  ["administration", "Administration", "activity-log", "Activity log"],
  ["administration", "Administration", "login-history", "Login history"],
  ["administration", "Administration", "corrections", "Corrections"],
] as const;

export type ReportKey = (typeof REPORTS)[number][2];
export const REPORT_KEYS = REPORTS.map((r) => r[2]) as ReportKey[];

export type ColumnType = "text" | "int" | "money" | "time" | "day" | "hour" | "pct";
export interface Column {
  key: string;
  label: string;
  type: ColumnType;
}
export type Cell = string | number | null;
export type Row = Record<string, Cell>;

export interface Filters {
  from?: string;
  through?: string;
  batch?: number;
  q?: string;
  status?: string;
  sort?: string;
  direction?: "asc" | "desc";
}

interface RunCtx {
  scope: Scope;
  event: EventRow;
  /** Half-open: start ≤ t < end. */
  start: string | null;
  end: string | null;
  batch?: number;
}

class Params {
  readonly values: unknown[] = [];
  add(v: unknown) {
    this.values.push(v);
    return `$${this.values.length}`;
  }
  /** `col` within the chosen days. */
  range(col: string, c: RunCtx) {
    const parts: string[] = [];
    if (c.start) parts.push(`${col} >= ${this.add(c.start)}::timestamptz`);
    if (c.end) parts.push(`${col} < ${this.add(c.end)}::timestamptz`);
    return parts.length ? parts.join(" and ") : "true";
  }
  batch(col: string, c: RunCtx) {
    return c.batch === undefined ? "true" : `${col} = ${this.add(c.batch)}::int`;
  }
  /** A Manila day ("2027-05-16") or hour ("2027-05-16 15:00") label for a timestamp. */
  day(col: string, c: RunCtx) {
    return `to_char(${col} at time zone ${this.add(c.event.zone)}, 'YYYY-MM-DD')`;
  }
  hour(col: string, c: RunCtx) {
    return `to_char(${col} at time zone ${this.add(c.event.zone)}, 'YYYY-MM-DD HH24:00')`;
  }
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const name = (r: { first_name: string; last_name: string; suffix: string | null }) => displayName(r);
const money = (v: unknown) => Number(v ?? 0);

const SOURCE: Record<string, string> = { online: "Online", walk_in: "Walk-in", admin: "Admin" };
const METHOD: Record<string, string> = { cash: "Cash", gcash: "GCash", bank: "Bank transfer" };
const STATUS: Record<string, string> = { active: "Active", review: "Waiting for review", cancelled: "Cancelled", merged: "Merged" };

function orderLabel(payment: string, pickup: string | null) {
  if (payment === "cancelled") return "Cancelled";
  if (payment === "unpaid") return "Unpaid";
  return { ready: "Ready for pickup", partial: "Partly claimed", claimed: "Claimed" }[pickup ?? ""] ?? "Paid";
}

const col = (key: string, label: string, type: ColumnType = "text"): Column => ({ key, label, type });
const PERSON_COLS = [
  col("reference", "Reference"), col("name", "Petrean"), col("batch", "Batch", "int"), col("source", "Source"),
  col("registeredBy", "Registered by"), col("registered", "Registered", "time"), col("status", "Status"),
];
const ORDER_COLS = [
  col("order", "Order"), col("name", "Petrean"), col("batch", "Batch", "int"), col("ordered", "Ordered", "time"),
  col("items", "Items"), col("amount", "Amount (PHP)", "money"), col("status", "Status"),
];
const AWARD_COLS = [
  col("round", "Round"), col("name", "Winner"), col("batch", "Batch", "int"), col("prize", "Prize"), col("drawn", "Drawn", "time"),
  col("status", "Status"), col("claimed", "Claimed", "time"), col("releasedBy", "Released by"),
];
const MONEY_BY_METHOD = [col("cash", "Cash (PHP)", "money"), col("gcash", "GCash (PHP)", "money"), col("bank", "Bank transfer (PHP)", "money")];
const LOG_COLS = [col("time", "Time", "time"), col("user", "User"), col("activity", "Activity"), col("record", "Record"), col("reason", "Reason")];

// ── Queries ───────────────────────────────────────────────────────────────────

type PersonFilter = "all" | "classmates" | "cancelled" | "duplicates" | "absent";

async function people(c: RunCtx, which: PersonFilter): Promise<Row[]> {
  const p = new Params();
  const status = which === "cancelled" ? "a.status in ('cancelled','merged')" : which === "duplicates" ? "a.status in ('active','review')" : "a.status = 'active'";
  const extra = {
    all: "true",
    classmates: "not a.is_organizer",
    cancelled: "true",
    duplicates: "exists(select 1 from spct_private.duplicate_reviews d where d.decision = 'pending' and a.id in (d.left_id, d.right_id))",
    absent: "not exists(select 1 from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null)",
  }[which];
  const rows = await c.scope.tx.query<{
    id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string; created_at: string;
    reference: string; source: string; gf: string; gl: string; gs: string | null; staff_name: string | null; changed_at: string | null;
  }>(
    `select a.id, a.first_name, a.last_name, a.suffix, a.batch_year, a.status, a.created_at, g.reference, g.source,
            g.first_name as gf, g.last_name as gl, g.suffix as gs, st.display_name as staff_name,
            (select max(l.created_at) from spct_private.audit_log l where l.target_id = a.id and l.action in ('attendee.cancelled','attendee.merged')) as changed_at
     from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id
     left join spct_private.staff st on st.id = g.staff_id
     where ${status} and ${extra} and ${p.range("a.created_at", c)} and ${p.batch("a.batch_year", c)}`,
    p.values,
  );
  return rows.map((r) => ({
    _id: r.id,
    reference: r.reference,
    name: name(r),
    batch: r.batch_year,
    source: SOURCE[r.source] ?? r.source,
    // Online: the contact who registered the group. At a desk: the staff member.
    registeredBy: r.source === "online" ? displayName({ first_name: r.gf, last_name: r.gl, suffix: r.gs }) : r.staff_name ?? "Staff",
    registered: iso(r.created_at),
    status: STATUS[r.status] ?? r.status,
    ...(which === "cancelled" ? { changed: iso(r.changed_at) } : {}),
  }));
}

/** Current admissions of active people (a voided arrival never counts), by arrival time. */
async function arrivals(c: RunCtx) {
  const p = new Params();
  return c.scope.tx.query<{
    id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; reference: string;
    arrived_at: string; station: string; staff_name: string; method: string; hour: string;
  }>(
    `select h.id, a.first_name, a.last_name, a.suffix, a.batch_year, g.reference, h.arrived_at, s.label as station, st.display_name as staff_name,
            h.method, ${p.hour("h.arrived_at", c)} as hour
     from spct_private.attendance h
     join spct_private.attendees a on a.id = h.attendee_id and a.status = 'active'
     join spct_private.registration_groups g on g.id = a.group_id
     join spct_private.stations s on s.id = h.station_id
     join spct_private.staff st on st.id = h.staff_id
     where h.void_at is null and ${p.range("h.arrived_at", c)} and ${p.batch("a.batch_year", c)}`,
    p.values,
  );
}

type OrderFilter = "all" | "pending" | "outstanding";

async function orders(c: RunCtx, which: OrderFilter): Promise<Row[]> {
  const p = new Params();
  const extra = {
    all: "true",
    pending: "v.payment = 'paid' and v.pickup <> 'claimed'",
    outstanding: "v.payment = 'unpaid'",
  }[which];
  const rows = await c.scope.tx.query<{
    id: string; number: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; created_at: string;
    total: string; payment: string; pickup: string | null; items: string | null;
  }>(
    `select o.id, o.number, a.first_name, a.last_name, a.suffix, a.batch_year, o.created_at, o.total, v.payment, v.pickup,
            (select string_agg(l.label || case when l.qty > 1 then ' ×' || l.qty else '' end, ', ' order by l.label)
             from spct_private.order_lines l where l.order_id = o.id) as items
     from spct_private.orders o
     join spct_private.v_order_status v on v.order_id = o.id
     join spct_private.attendees a on a.id = o.attendee_id
     where ${extra} and ${p.range("o.created_at", c)} and ${p.batch("a.batch_year", c)}`,
    p.values,
  );
  return rows.map((r) => ({
    _id: r.id,
    order: r.number,
    name: name(r),
    batch: r.batch_year,
    ordered: iso(r.created_at),
    items: r.items ?? "",
    amount: money(r.total),
    status: orderLabel(r.payment, r.pickup),
  }));
}

/** Units per order line or per bundle part, from orders that are not cancelled. */
async function units(c: RunCtx, bundles: boolean): Promise<Row[]> {
  const p = new Params();
  const scopeSql = `o.cancelled_at is null and ${p.range("o.created_at", c)} and ${p.batch("a.batch_year", c)}`;
  if (!bundles) {
    // A bundle line counts whole bundles: released once every part of it is handed over.
    const rows = await c.scope.tx.query<{ label: string; ordered: number; released: number }>(
      `select l.label, sum(l.qty)::int as ordered,
              sum((select coalesce(min((x.released * l.qty) / x.qty), 0) from spct_private.allocations x where x.line_id = l.id))::int as released
       from spct_private.order_lines l
       join spct_private.orders o on o.id = l.order_id
       join spct_private.attendees a on a.id = o.attendee_id
       where ${scopeSql}
       group by l.label`,
      p.values,
    );
    return rows.map((r) => ({ _id: r.label, item: r.label, ordered: r.ordered, released: r.released, remaining: r.ordered - r.released }));
  }
  const rows = await c.scope.tx.query<{ sku_id: string; name: string; variant: string; ordered: number; released: number }>(
    `select k.id as sku_id, pr.name, k.variant, sum(x.qty)::int as ordered, sum(x.released)::int as released
     from spct_private.allocations x
     join spct_private.order_lines l on l.id = x.line_id
     join spct_private.orders o on o.id = x.order_id
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.skus k on k.id = x.sku_id
     join spct_private.products pr on pr.id = k.product_id
     where exists(select 1 from spct_private.bundle_parts b where b.bundle_id = l.product_id) and ${scopeSql}
     group by k.id, pr.name, k.variant`,
    p.values,
  );
  return rows.map((r) => {
    const item = r.variant === "Standard" ? r.name : `${r.name} · ${r.variant}`;
    return { _id: r.sku_id, item, ordered: r.ordered, released: r.released, remaining: r.ordered - r.released };
  });
}

/** Unreversed payments by payment time: the register shows what stands; reversals have their own report. */
async function payments(c: RunCtx): Promise<Row[]> {
  const p = new Params();
  const rows = await c.scope.tx.query<{ id: string; number: string; batch_year: number; paid_at: string; cashier: string; method: string; reference: string | null; amount: string }>(
    `select y.id, o.number, a.batch_year, y.paid_at, st.display_name as cashier, y.method, y.reference, y.amount
     from spct_private.payments y
     join spct_private.orders o on o.id = y.order_id
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.staff st on st.id = y.received_by
     where y.reversed_at is null and ${p.range("y.paid_at", c)} and ${p.batch("a.batch_year", c)}`,
    p.values,
  );
  return rows.map((r) => ({
    _id: r.id,
    order: r.number,
    batch: r.batch_year,
    paid: iso(r.paid_at),
    cashier: r.cashier,
    method: METHOD[r.method] ?? r.method,
    reference: r.reference ?? "—",
    amount: money(r.amount),
  }));
}

/**
 * Signed movements per day or per cashier: gross counts every payment taken in the period (even
 * one reversed later), reversals count when they are posted, and net is the difference.
 */
async function signedTotals(c: RunCtx, by: "day" | "cashier"): Promise<Row[]> {
  const p = new Params();
  // By day: the Manila day of the movement. By cashier: the staff member (by id, so two people with
  // the same name stay apart), labelled with their name.
  const zone = by === "day" ? p.add(c.event.zone) : "";
  const key = (at: string) => (by === "day" ? `to_char(${at} at time zone ${zone}, 'YYYY-MM-DD')` : "st.id::text");
  const label = (at: string) => (by === "day" ? key(at) : "st.display_name");
  const rows = await c.scope.tx.query<{ k: string; label: string; kind: "pay" | "rev"; method: string; amount: string; n: number }>(
    `select ${key("y.paid_at")} as k, ${label("y.paid_at")} as label, 'pay' as kind, y.method, sum(y.amount) as amount, count(*)::int as n
     from spct_private.payments y
     join spct_private.orders o on o.id = y.order_id
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.staff st on st.id = y.received_by
     where ${p.range("y.paid_at", c)} and ${p.batch("a.batch_year", c)}
     group by 1, 2, 4
     union all
     select ${key("y.reversed_at")}, ${label("y.reversed_at")}, 'rev', y.method, sum(y.amount), count(*)::int
     from spct_private.payments y
     join spct_private.orders o on o.id = y.order_id
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.staff st on st.id = y.received_by
     where y.reversed_at is not null and ${p.range("y.reversed_at", c)} and ${p.batch("a.batch_year", c)}
     group by 1, 2, 4`,
    p.values,
  );
  const out = new Map<string, Row>();
  for (const r of rows) {
    const row = out.get(r.k) ?? { _id: r.k, [by]: r.label, payments: 0, cash: 0, gcash: 0, bank: 0, gross: 0, reversals: 0, net: 0 };
    if (r.kind === "pay") {
      row.payments = (row.payments as number) + r.n;
      row[r.method] = (row[r.method] as number) + money(r.amount);
      row.gross = (row.gross as number) + money(r.amount);
    } else row.reversals = (row.reversals as number) + money(r.amount);
    row.net = (row.gross as number) - (row.reversals as number);
    out.set(r.k, row);
  }
  return [...out.values()];
}

async function awardRows(c: RunCtx, which: "active" | "unclaimed"): Promise<Row[]> {
  const p = new Params();
  const rows = await c.scope.tx.query<{
    id: string; round: number; first_name: string; last_name: string; suffix: string | null; batch_year: number; prize: string;
    drawn_at: string; claimed_at: string | null; claimer: string | null;
  }>(
    `select w.id, (select count(*)::int from spct_private.draws x where x.created_at < d.created_at or (x.created_at = d.created_at and x.id <= d.id)) as round,
            a.first_name, a.last_name, a.suffix, a.batch_year, z.name as prize, d.created_at as drawn_at, w.claimed_at, st.display_name as claimer
     from spct_private.awards w
     join spct_private.draws d on d.id = w.draw_id
     join spct_private.prizes z on z.id = d.prize_id
     join spct_private.attendees a on a.id = w.attendee_id
     left join spct_private.staff st on st.id = w.claimed_by
     where w.void_at is null ${which === "unclaimed" ? "and w.claimed_at is null" : ""}
       and ${p.range("d.created_at", c)} and ${p.batch("a.batch_year", c)}`,
    p.values,
  );
  return rows.map((r) => ({
    _id: r.id,
    round: `RF-${String(r.round).padStart(3, "0")}`,
    name: name(r),
    batch: r.batch_year,
    prize: r.prize,
    drawn: iso(r.drawn_at),
    status: r.claimed_at ? "Claimed" : "Unclaimed",
    claimed: iso(r.claimed_at),
    releasedBy: r.claimer ?? "—",
  }));
}

const CORRECTIONS = [
  "attendance.voided", "attendee.cancelled", "attendee.corrected", "attendee.restored", "attendee.merged", "duplicate.distinct", "pass.reissued", "order.cancelled",
  "payment.reversed", "order.release_undone", "stock.adjusted", "raffle.redrawn", "content.archived", "campaign.cancelled",
];

/** "payment.reversed" → "Payment reversed". */
const activity = (action: string) => {
  const words = action.replace(/[._]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

async function auditRows(c: RunCtx, which: "all" | "logins" | "corrections"): Promise<Row[]> {
  const p = new Params();
  const filter = which === "logins" ? "l.action = 'staff.login'" : which === "corrections" ? `l.action = any(${p.add(CORRECTIONS)}::text[])` : "true";
  const rows = await c.scope.tx.query<{
    id: string; created_at: string; action: string; target_type: string; details: Record<string, unknown>; staff_name: string | null;
    group_id: string | null; roles: string | null;
  }>(
    `select l.id, l.created_at, l.action, l.target_type, l.details, st.display_name as staff_name, l.group_id,
            (select string_agg(r.name, ', ' order by r.name) from spct_private.assignments x join spct_private.roles r on r.code = x.role_code
             where x.staff_id = l.staff_id) as roles
     from spct_private.audit_log l
     left join spct_private.staff st on st.id = l.staff_id
     where ${filter} and ${p.range("l.created_at", c)}`,
    p.values,
  );
  return rows.map((r): Row => {
    const user = r.staff_name ?? (r.group_id ? "Registrant" : "System");
    if (which === "logins") return { _id: r.id, user, roles: r.roles ?? "—", time: iso(r.created_at) };
    const d = r.details ?? {};
    // Audit details never hold contact details or tokens; show only the plain labels they carry.
    const label = ["order", "number", "title", "prize", "section", "station", "kind"].map((k) => d[k]).find((v) => typeof v === "string" || typeof v === "number");
    return {
      _id: r.id,
      time: iso(r.created_at),
      user,
      activity: activity(r.action),
      record: [activity(r.target_type), label].filter(Boolean).join(" · "),
      reason: typeof d.reason === "string" ? d.reason : "",
    };
  });
}

// ── The catalog ───────────────────────────────────────────────────────────────

interface Def {
  basis: string;
  note?: string;
  /** No batch filter: whole-event or whole-shift figures. */
  full?: boolean;
  /** No date filter: current state. */
  current?: boolean;
  /** Beyond `reports`. */
  needs?: Permission;
  /** The column the status filter applies to. */
  tag?: string;
  sort: Array<[string, "asc" | "desc"]>;
  columns(c: RunCtx): Promise<Column[]> | Column[];
  rows(c: RunCtx): Promise<Row[]>;
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);

async function stationLabels(c: RunCtx) {
  return (await c.scope.tx.query<{ label: string }>("select label from spct_private.stations order by label")).map((r) => r.label);
}

const DEFS: Record<ReportKey, Def> = {
  "batch-participation": {
    basis: "Registration date",
    note: "Counts active people registered in the period, with how many of them are checked in. Every graduation year is listed, including years with nobody yet.",
    sort: [["checkedIn", "desc"], ["registered", "desc"], ["batch", "desc"]],
    columns: () => [col("batch", "Batch", "int"), col("registered", "Registered", "int"), col("checkedIn", "Checked in", "int"), col("expected", "Expected", "int"), col("attendance", "Attendance", "pct")],
    async rows(c) {
      const p = new Params();
      const rows = await c.scope.tx.query<{ year: number; registered: number; present: number }>(
        `select y.year, count(a.id)::int as registered,
                count(a.id) filter (where exists(select 1 from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null))::int as present
         from generate_series(${p.add(c.batch ?? c.event.min_batch)}::int, ${p.add(c.batch ?? c.event.max_batch)}::int) as y(year)
         left join spct_private.attendees a on a.batch_year = y.year and a.status = 'active' and ${p.range("a.created_at", c)}
         group by y.year`,
        p.values,
      );
      return rows.map((r) => ({
        _id: String(r.year), batch: r.year, registered: r.registered, checkedIn: r.present, expected: r.registered - r.present, attendance: pct(r.present, r.registered),
      }));
    },
  },
  "registration-trend": {
    basis: "Registration date",
    sort: [["day", "asc"]],
    columns: () => [col("day", "Day", "day"), col("registered", "Registered", "int"), col("online", "Online", "int"), col("walkIn", "Walk-in", "int"), col("admin", "Admin", "int")],
    async rows(c) {
      const p = new Params();
      const rows = await c.scope.tx.query<{ day: string; source: string; n: number }>(
        `select ${p.day("a.created_at", c)} as day, g.source, count(*)::int as n
         from spct_private.attendees a join spct_private.registration_groups g on g.id = a.group_id
         where a.status = 'active' and ${p.range("a.created_at", c)} and ${p.batch("a.batch_year", c)}
         group by 1, 2`,
        p.values,
      );
      const out = new Map<string, Row>();
      for (const r of rows) {
        const row = out.get(r.day) ?? { _id: r.day, day: r.day, registered: 0, online: 0, walkIn: 0, admin: 0 };
        row.registered = (row.registered as number) + r.n;
        const k = r.source === "walk_in" ? "walkIn" : r.source;
        row[k] = (row[k] as number) + r.n;
        out.set(r.day, row);
      }
      return [...out.values()];
    },
  },
  "arrival-trend": {
    basis: "Check-in date",
    sort: [["hour", "asc"]],
    columns: () => [col("hour", "Hour (PHT)", "hour"), col("checkIns", "Check-ins", "int")],
    async rows(c) {
      const counts = new Map<string, number>();
      for (const r of await arrivals(c)) counts.set(r.hour, (counts.get(r.hour) ?? 0) + 1);
      return [...counts].map(([hour, n]) => ({ _id: hour, hour, checkIns: n }));
    },
  },
  "master-list": {
    basis: "Registration date", tag: "source", sort: [["registered", "desc"]], columns: () => PERSON_COLS,
    rows: (c) => people(c, "all"),
  },
  classmates: {
    basis: "Registration date", note: "People registered by someone else in their group.", tag: "source", sort: [["registered", "desc"]],
    columns: () => PERSON_COLS, rows: (c) => people(c, "classmates"),
  },
  "cancellations-merges": {
    basis: "Registration date", tag: "status", sort: [["changed", "desc"]],
    columns: () => [...PERSON_COLS, col("changed", "Changed", "time")], rows: (c) => people(c, "cancelled"),
  },
  "possible-duplicates": {
    basis: "Registration date", note: "Everyone in a pair still waiting for review. A pair is never proof: staff decide.", tag: "status",
    sort: [["name", "asc"]], columns: () => PERSON_COLS, rows: (c) => people(c, "duplicates"),
  },
  "check-in-register": {
    basis: "Check-in date", tag: "station", sort: [["checkedIn", "desc"]],
    columns: () => [col("reference", "Reference"), col("name", "Petrean"), col("batch", "Batch", "int"), col("checkedIn", "Checked in", "time"), col("station", "Station"), col("staff", "Staff"), col("method", "Method")],
    async rows(c) {
      return (await arrivals(c)).map((r) => ({
        _id: r.id, reference: r.reference, name: name(r), batch: r.batch_year, checkedIn: iso(r.arrived_at), station: r.station, staff: r.staff_name,
        method: r.method === "scan" ? "QR scan" : r.method === "manual" ? "Name lookup" : r.method === "walk_in" ? "Walk-in" : r.method,
      }));
    },
  },
  "hourly-arrivals": {
    basis: "Check-in date", sort: [["hour", "asc"]],
    async columns(c) {
      return [col("hour", "Hour (PHT)", "hour"), col("arrivals", "Arrivals", "int"), ...(await stationLabels(c)).map((s) => col(`station:${s}`, s, "int"))];
    },
    async rows(c) {
      const stations = await stationLabels(c);
      const out = new Map<string, Row>();
      for (const r of await arrivals(c)) {
        const row = out.get(r.hour) ?? { _id: r.hour, hour: r.hour, arrivals: 0, ...Object.fromEntries(stations.map((s) => [`station:${s}`, 0])) };
        row.arrivals = (row.arrivals as number) + 1;
        row[`station:${r.station}`] = ((row[`station:${r.station}`] as number) ?? 0) + 1;
        out.set(r.hour, row);
      }
      return [...out.values()];
    },
  },
  "by-station": {
    basis: "Check-in date", sort: [["arrivals", "desc"]],
    columns: () => [col("station", "Station"), col("arrivals", "Arrivals", "int"), col("first", "First arrival", "time"), col("last", "Last arrival", "time")],
    async rows(c) {
      const out = new Map<string, Row>();
      for (const r of await arrivals(c)) {
        const t = iso(r.arrived_at)!;
        const row = out.get(r.station) ?? { _id: r.station, station: r.station, arrivals: 0, first: t, last: t };
        row.arrivals = (row.arrivals as number) + 1;
        if (t < (row.first as string)) row.first = t;
        if (t > (row.last as string)) row.last = t;
        out.set(r.station, row);
      }
      return [...out.values()];
    },
  },
  "not-checked-in": {
    basis: "Registration date", tag: "source", sort: [["name", "asc"]],
    columns: () => [col("reference", "Reference"), col("name", "Petrean"), col("batch", "Batch", "int"), col("source", "Source"), col("registered", "Registered", "time")],
    rows: (c) => people(c, "absent"),
  },
  "order-register": {
    basis: "Order date", note: "Every order placed in the period, cancelled ones included (marked).", tag: "status", sort: [["ordered", "desc"]],
    columns: () => ORDER_COLS, rows: (c) => orders(c, "all"),
  },
  "items-sizes": {
    basis: "Order date", note: "Units per item and size from orders that aren’t cancelled; a bundle counts as one unit, released once every part is handed over.",
    sort: [["item", "asc"]],
    columns: () => [col("item", "Product · size"), col("ordered", "Ordered", "int"), col("released", "Released", "int"), col("remaining", "Remaining", "int")],
    rows: (c) => units(c, false),
  },
  "bundle-components": {
    basis: "Order date", note: "Bundle contents only, per physical item and size. Items bought on their own are excluded.", sort: [["item", "asc"]],
    columns: () => [col("item", "Product · size"), col("ordered", "Ordered", "int"), col("released", "Released", "int"), col("remaining", "Remaining", "int")],
    rows: (c) => units(c, true),
  },
  "pending-pickup": {
    basis: "Order date", note: "Paid orders with items still to hand over.", tag: "status", sort: [["ordered", "asc"]],
    columns: () => ORDER_COLS, rows: (c) => orders(c, "pending"),
  },
  "payment-register": {
    basis: "Payment date",
    note: "Payments that stand. A payment reversed later is left out here and listed under Reversals; Daily totals count it on its payment day and subtract it on its reversal day.",
    tag: "method", sort: [["paid", "desc"]],
    columns: () => [col("order", "Order"), col("batch", "Batch", "int"), col("paid", "Payment time", "time"), col("cashier", "Cashier"), col("method", "Method"), col("reference", "Reference"), col("amount", "Amount (PHP)", "money")],
    rows: payments,
  },
  "daily-totals": {
    basis: "Payment date (reversals by reversal date)",
    note: "Gross is every payment taken that day, including ones reversed later. Reversals count on the day they were posted. Net = gross − reversals.",
    sort: [["day", "asc"]],
    columns: () => [col("day", "Payment day", "day"), col("payments", "Payments", "int"), ...MONEY_BY_METHOD, col("gross", "Gross (PHP)", "money"), col("reversals", "Reversals (PHP)", "money"), col("net", "Net (PHP)", "money")],
    rows: (c) => signedTotals(c, "day"),
  },
  cashiers: {
    basis: "Payment date (reversals by reversal date)",
    note: "Per cashier who received the money. A reversal counts against the cashier who took the payment, in the period it was posted.",
    sort: [["cashier", "asc"]],
    columns: () => [col("cashier", "Cashier"), col("payments", "Payments", "int"), ...MONEY_BY_METHOD, col("gross", "Gross (PHP)", "money"), col("reversals", "Reversals (PHP)", "money"), col("net", "Net (PHP)", "money")],
    rows: (c) => signedTotals(c, "cashier"),
  },
  "outstanding-orders": {
    basis: "Order date", note: "Active orders with no payment yet. Admission stays free.", sort: [["ordered", "asc"]],
    columns: () => ORDER_COLS, rows: (c) => orders(c, "outstanding"),
  },
  reversals: {
    basis: "Reversal date", sort: [["reversed", "desc"]],
    columns: () => [col("order", "Order"), col("reversed", "Reversed", "time"), col("method", "Method"), col("cashier", "Original cashier"), col("reversedBy", "Reversed by"), col("amount", "Amount (PHP)", "money"), col("reason", "Reason")],
    async rows(c) {
      const p = new Params();
      const rows = await c.scope.tx.query<{ id: string; number: string; reversed_at: string; method: string; cashier: string; reverser: string; amount: string; reason: string }>(
        `select y.id, o.number, y.reversed_at, y.method, st.display_name as cashier, rv.display_name as reverser, y.amount, y.reason
         from spct_private.payments y
         join spct_private.orders o on o.id = y.order_id
         join spct_private.attendees a on a.id = o.attendee_id
         join spct_private.staff st on st.id = y.received_by
         join spct_private.staff rv on rv.id = y.reversed_by
         where y.reversed_at is not null and ${p.range("y.reversed_at", c)} and ${p.batch("a.batch_year", c)}`,
        p.values,
      );
      return rows.map((r) => ({
        _id: r.id, order: r.number, reversed: iso(r.reversed_at), method: METHOD[r.method] ?? r.method, cashier: r.cashier, reversedBy: r.reverser,
        amount: money(r.amount), reason: r.reason,
      }));
    },
  },
  "cash-counts": {
    basis: "Cash count day", full: true,
    note: "Physical cash only, per cashier and Manila business day, every count kept (a correction is a new count). Counts cover the whole shift across all batches.",
    sort: [["day", "desc"], ["recorded", "desc"]],
    columns: () => [col("day", "Day", "day"), col("cashier", "Cashier"), col("expected", "Expected (PHP)", "money"), col("counted", "Counted (PHP)", "money"), col("difference", "Difference (PHP)", "money"), col("note", "Note"), col("recorded", "Recorded", "time"), col("recordedBy", "Recorded by")],
    async rows(c) {
      const p = new Params();
      const where: string[] = [];
      // business_day is already a Manila date.
      if (c.start) where.push(`k.business_day >= (${p.add(c.start)}::timestamptz at time zone ${p.add(c.event.zone)})::date`);
      if (c.end) where.push(`k.business_day < (${p.add(c.end)}::timestamptz at time zone ${p.add(c.event.zone)})::date`);
      const rows = await c.scope.tx.query<{ id: string; day: string; cashier: string; expected: string; counted: string; note: string | null; created_at: string; recorder: string }>(
        `select k.id, to_char(k.business_day, 'YYYY-MM-DD') as day, st.display_name as cashier, k.expected, k.counted, k.note, k.created_at, rc.display_name as recorder
         from spct_private.cash_counts k
         join spct_private.staff st on st.id = k.cashier_id
         join spct_private.staff rc on rc.id = k.staff_id
         ${where.length ? `where ${where.join(" and ")}` : ""}`,
        p.values,
      );
      return rows.map((r) => ({
        _id: r.id, day: r.day, cashier: r.cashier, expected: money(r.expected), counted: money(r.counted), difference: money(r.counted) - money(r.expected),
        note: r.note ?? "", recorded: iso(r.created_at), recordedBy: r.recorder,
      }));
    },
  },
  "stock-balances": {
    basis: "Current stock", full: true, current: true, note: "Current balances of physical items across all batches.", sort: [["product", "asc"], ["size", "asc"]],
    columns: () => [col("product", "Product"), col("size", "Size"), col("onHand", "On hand", "int"), col("reserved", "Reserved", "int"), col("released", "Released", "int"), col("available", "Available", "int")],
    rows: (c) => stock(c, false),
  },
  "low-stock": {
    basis: "Current stock", full: true, current: true, sort: [["available", "asc"]],
    columns: () => [col("product", "Product"), col("size", "Size"), col("onHand", "On hand", "int"), col("reserved", "Reserved", "int"), col("released", "Released", "int"), col("available", "Available", "int")],
    rows: (c) => stock(c, true),
  },
  awards: {
    basis: "Draw date", note: "Current winners; a redrawn result is in Redraw history.", tag: "status", sort: [["drawn", "desc"]],
    columns: () => AWARD_COLS, rows: (c) => awardRows(c, "active"),
  },
  "unclaimed-prizes": {
    basis: "Draw date", sort: [["drawn", "asc"]], columns: () => AWARD_COLS, rows: (c) => awardRows(c, "unclaimed"),
  },
  "prizes-sponsors": {
    basis: "Draw date", note: "Prize quantity is the current stock of the prize; awarded counts current winners drawn in the period.", sort: [["prize", "asc"]],
    columns: () => [col("prize", "Prize"), col("sponsor", "Sponsor"), col("quantity", "Quantity", "int"), col("awarded", "Awarded", "int"), col("claimed", "Claimed", "int"), col("unclaimed", "Unclaimed", "int")],
    async rows(c) {
      const p = new Params();
      const rows = await c.scope.tx.query<{ id: string; name: string; sponsor: string | null; qty: number; awarded: number; claimed: number }>(
        `select z.id, z.name, z.sponsor, z.qty,
                count(w.id)::int as awarded, count(w.claimed_at)::int as claimed
         from spct_private.prizes z
         left join spct_private.draws d on d.prize_id = z.id and ${p.range("d.created_at", c)}
         left join spct_private.awards w on w.draw_id = d.id and w.void_at is null
           and exists(select 1 from spct_private.attendees a where a.id = w.attendee_id and ${p.batch("a.batch_year", c)})
         group by z.id, z.name, z.sponsor, z.qty`,
        p.values,
      );
      return rows.map((r) => ({ _id: r.id, prize: r.name, sponsor: r.sponsor ?? "—", quantity: r.qty, awarded: r.awarded, claimed: r.claimed, unclaimed: r.awarded - r.claimed }));
    },
  },
  "redraw-history": {
    basis: "Redraw date", sort: [["redrawn", "desc"]],
    columns: () => [col("round", "Round"), col("name", "Original winner"), col("batch", "Batch", "int"), col("prize", "Prize"), col("reason", "Reason"), col("replacedBy", "Replaced by"), col("redrawn", "Redrawn", "time")],
    async rows(c) {
      const p = new Params();
      const rows = await c.scope.tx.query<{
        id: string; round: number; first_name: string; last_name: string; suffix: string | null; batch_year: number; prize: string; reason: string;
        void_at: string; rf: string | null; rl: string | null; rs: string | null;
      }>(
        `select w.id, (select count(*)::int from spct_private.draws x where x.created_at < d.created_at or (x.created_at = d.created_at and x.id <= d.id)) as round,
                a.first_name, a.last_name, a.suffix, a.batch_year, z.name as prize, w.reason, w.void_at,
                ra.first_name as rf, ra.last_name as rl, ra.suffix as rs
         from spct_private.awards w
         join spct_private.draws d on d.id = w.draw_id
         join spct_private.prizes z on z.id = d.prize_id
         join spct_private.attendees a on a.id = w.attendee_id
         left join spct_private.awards rw on rw.replaces = w.id
         left join spct_private.attendees ra on ra.id = rw.attendee_id
         where w.void_at is not null and ${p.range("w.void_at", c)} and ${p.batch("a.batch_year", c)}`,
        p.values,
      );
      return rows.map((r) => ({
        _id: r.id, round: `RF-${String(r.round).padStart(3, "0")}`, name: name(r), batch: r.batch_year, prize: r.prize, reason: r.reason ?? "",
        replacedBy: r.rf ? displayName({ first_name: r.rf, last_name: r.rl ?? "", suffix: r.rs }) : "—", redrawn: iso(r.void_at),
      }));
    },
  },
  "activity-log": {
    basis: "Activity date", full: true, needs: "logs", sort: [["time", "desc"]], columns: () => LOG_COLS, rows: (c) => auditRows(c, "all"),
  },
  "login-history": {
    basis: "Sign-in date", full: true, needs: "logs", note: "Sign-ins to this event only.", sort: [["time", "desc"]],
    columns: () => [col("user", "User"), col("roles", "Roles"), col("time", "Sign-in time", "time")],
    rows: (c) => auditRows(c, "logins"),
  },
  corrections: {
    basis: "Activity date", full: true, needs: "logs", note: "Undone arrivals, cancellations, reversals, returns, redraws, stock adjustments and other corrections.",
    sort: [["time", "desc"]], columns: () => LOG_COLS, rows: (c) => auditRows(c, "corrections"),
  },
};

async function stock(c: RunCtx, low: boolean): Promise<Row[]> {
  const p = new Params();
  const rows = await c.scope.tx.query<{ id: string; name: string; variant: string; on_hand: number; reserved: number; released: number }>(
    `select k.id, pr.name, k.variant, k.on_hand, k.reserved,
            coalesce((select sum(x.released) from spct_private.allocations x where x.sku_id = k.id), 0)::int as released
     from spct_private.skus k join spct_private.products pr on pr.id = k.product_id
     where not exists(select 1 from spct_private.bundle_parts b where b.bundle_id = pr.id)
       ${low ? `and k.on_hand - k.reserved <= ${p.add(lowStock(c.event))}::int` : ""}`,
    p.values,
  );
  return rows.map((r) => ({
    _id: r.id, product: r.name, size: r.variant === "Standard" ? "—" : r.variant, onHand: r.on_hand, reserved: r.reserved, released: r.released,
    available: r.on_hand - r.reserved,
  }));
}

// ── Running a report ─────────────────────────────────────────────────────────

export const reportTitle = (key: ReportKey) => {
  const r = REPORTS.find((x) => x[2] === key)!;
  return { area: r[0], areaTitle: r[1], title: r[3] };
};

export const reportNeeds = (key: ReportKey): Permission | undefined => DEFS[key].needs;

/** Midnight in the event's zone at the start of `day`, as an instant. */
async function startOfDay(scope: Scope, day: string, zone: string): Promise<string> {
  const row = await one<{ t: string }>(scope.tx, "select ($1::date::timestamp at time zone $2) as t", [day, zone]);
  return new Date(row!.t).toISOString();
}

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

/** How a cell reads on screen and in a file: Manila times, pesos with centavos. */
export function cellText(value: Cell, type: ColumnType, zone: string): string {
  if (value === null || value === undefined) return "";
  if (type === "money") return (Number(value) / 100).toFixed(2);
  if (type === "pct") return `${value}%`;
  if (type === "time") {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date(value as string));
    const get = (t: string) => parts.find((x) => x.type === t)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
  }
  return String(value);
}

export interface ReportResult {
  key: ReportKey;
  area: string;
  areaTitle: string;
  title: string;
  basis: string;
  note?: string;
  full: boolean;
  current: boolean;
  columns: Column[];
  /** Filtered and sorted, not paged. */
  rows: Row[];
  /** Values the status filter accepts (from the tag column). */
  tags: string[];
  /** Sums of the money columns over the filtered rows. */
  totals: Record<string, number>;
  filters: Filters;
}

/** Runs one report with the given filters: the same rows for the screen (then paged) and for an export (whole). */
export async function runReport(scope: Scope, event: EventRow, key: ReportKey, filters: Filters): Promise<ReportResult> {
  const def = DEFS[key];
  const c: RunCtx = {
    scope,
    event,
    start: !def.current && filters.from ? await startOfDay(scope, filters.from, event.zone) : null,
    end: !def.current && filters.through ? await startOfDay(scope, nextDay(filters.through), event.zone) : null,
    batch: def.full ? undefined : filters.batch,
  };
  const columns = await def.columns(c);
  let rows = await def.rows(c);
  const tags = def.tag ? [...new Set(rows.map((r) => String(r[def.tag!] ?? "")))].filter(Boolean).sort(collator.compare) : [];
  if (def.tag && filters.status) rows = rows.filter((r) => String(r[def.tag!]) === filters.status);
  const q = filters.q?.trim().toLowerCase();
  if (q) rows = rows.filter((r) => columns.some((k) => cellText(r[k.key] ?? null, k.type, event.zone).toLowerCase().includes(q)));

  const chosen = filters.sort && columns.some((k) => k.key === filters.sort) ? [[filters.sort, filters.direction ?? "asc"] as [string, "asc" | "desc"]] : def.sort;
  const typeOf = new Map(columns.map((k) => [k.key, k.type]));
  rows.sort((a, b) => {
    for (const [k, dir] of chosen) {
      const x = a[k] ?? null;
      const y = b[k] ?? null;
      let d = 0;
      if (x === null || y === null) d = x === y ? 0 : x === null ? 1 : -1;
      else if (typeof x === "number" && typeof y === "number") d = x - y;
      else d = typeOf.get(k) === "time" ? Date.parse(String(x)) - Date.parse(String(y)) : collator.compare(String(x), String(y));
      if (d) return dir === "desc" ? -d : d;
    }
    // The row id as the final tie-breaker, so pages never overlap.
    return String(a._id) < String(b._id) ? -1 : String(a._id) > String(b._id) ? 1 : 0;
  });
  const totals = Object.fromEntries(columns.filter((k) => k.type === "money").map((k) => [k.key, rows.reduce((t, r) => t + Number(r[k.key] ?? 0), 0)]));
  const t = reportTitle(key);
  return {
    key, ...t, basis: def.basis, note: def.note, full: !!def.full, current: !!def.current, columns, rows, tags, totals,
    filters: { ...filters, ...(def.full ? { batch: undefined } : {}), ...(def.current ? { from: undefined, through: undefined } : {}) },
  };
}

function nextDay(day: string): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** A spreadsheet must never read a cell as a formula. */
export function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) || /^[\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * The export file: labelled with the event, time zone, filters, operator and generation time; then
 * the same columns and rows as the screen, and a total row for money columns.
 */
export function toCsv(r: ReportResult, meta: { event: EventRow; operator: string; generatedAt: Date }): string {
  const zone = meta.event.zone;
  const period = r.current
    ? "Current"
    : `${r.filters.from ?? "Start"} to ${r.filters.through ?? "now"} (${zone})`;
  const filters = [
    `${r.basis} · ${period}`,
    r.full ? "All batches" : r.filters.batch ? `Batch ${r.filters.batch}` : "All batches",
    r.filters.status ? `Status ${r.filters.status}` : "",
    r.filters.q ? `Search “${r.filters.q}”` : "",
  ].filter(Boolean).join(" / ");
  const header = [
    `SPCT · ${meta.event.title}`,
    `${r.areaTitle} · ${r.title}`,
    filters,
    `Generated by ${meta.operator} · ${cellText(meta.generatedAt.toISOString(), "time", zone)} ${zone} · ${r.rows.length} rows`,
    ...(r.note ? [r.note] : []),
  ];
  const lines = header.map((h) => csvCell(h));
  lines.push("");
  lines.push(r.columns.map((k) => csvCell(k.label)).join(","));
  for (const row of r.rows) lines.push(r.columns.map((k) => csvCell(cellText(row[k.key] ?? null, k.type, zone))).join(","));
  if (Object.keys(r.totals).length) {
    lines.push(r.columns.map((k, i) => csvCell(i === 0 ? "Total" : k.key in r.totals ? cellText(r.totals[k.key], "money", zone) : "")).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}
