import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { forbidden } from "../errors.ts";
import { loadEvent, PAYMENT_METHODS } from "../event.ts";
import { once } from "../idempotency.ts";
import { centavos, peso } from "../merch.ts";
import { isDay, paging, sorting } from "../paging.ts";
import { displayName } from "../people.ts";
import { can, requirePermission, requireStaff, type StaffContext } from "../staff.ts";
import { Fields, integer, isUuid, object, text } from "../validate.ts";
import { result, type Handler } from "./types.ts";


/** Staff with `own` see only money they received; `all` sees every cashier. */
function collectionScope(staff: StaffContext, asked: string | null) {
  requirePermission(staff, "own", "all");
  if (can(staff, "all")) return asked && isUuid(asked) ? asked : undefined;
  if (asked && asked !== staff.staffId) throw forbidden("You can see only your own collections.");
  return staff.staffId;
}

const COLLECTION_SORTS: Record<string, string> = {
  paid: "p.paid_at",
  amount: "p.amount",
  method: "p.method",
  number: "o.number",
};

/** The payment register: every recorded payment, reversed ones included and marked. */
export const listCollections: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  const q = req.query;
  const cashier = collectionScope(staff, q.get("cashierId"));
  const event = await loadEvent(scope);
  const params: unknown[] = [event.zone];
  // $1 is the event's time zone; naming it here keeps its type known even when no date filter uses it.
  const where: string[] = ["$1::text is not null"];
  const add = (sql: (n: string) => string, value: unknown) => {
    params.push(value);
    where.push(sql(`$${params.length}`));
  };
  if (cashier) add((n) => `p.received_by = ${n}`, cashier);
  const search = q.get("q")?.trim();
  if (search) add((n) => `(o.number ilike ${n} or p.reference ilike ${n} or (a.first_name || ' ' || a.last_name) ilike ${n})`, `%${search}%`);
  const batch = Number.parseInt(q.get("batch") ?? "", 10);
  if (Number.isInteger(batch)) add((n) => `a.batch_year = ${n}`, batch);
  const status = q.get("status") ?? "";
  if ((PAYMENT_METHODS as string[]).includes(status)) add((n) => `p.method = ${n}`, status);
  if (status === "reversed") where.push("p.reversed_at is not null");
  if (status === "active") where.push("p.reversed_at is null");
  if (isDay(q.get("from") ?? "")) add((n) => `(p.paid_at at time zone $1)::date >= ${n}::date`, q.get("from"));
  if (isDay(q.get("through") ?? "")) add((n) => `(p.paid_at at time zone $1)::date <= ${n}::date`, q.get("through"));
  const filter = `where ${where.join(" and ")}`;
  const from = `from spct_private.payments p
     join spct_private.orders o on o.id = p.order_id
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.staff r on r.id = p.received_by
     left join spct_private.staff v on v.id = p.reversed_by`;
  const { page, pageSize, offset } = paging(q);
  const [{ total }] = await scope.tx.query<{ total: number }>(`select count(*)::int as total ${from} ${filter}`, params);
  const rows = await scope.tx.query<{
    id: string; order_id: string; number: string; first_name: string; last_name: string; suffix: string | null; batch_year: number;
    amount: string | number; method: string; reference: string | null; paid_at: string; business_day: string; received_by: string; cashier: string;
    reversed_at: string | null; reversed_by_name: string | null; reason: string | null;
  }>(
    `select p.id, o.id as order_id, o.number, a.first_name, a.last_name, a.suffix, a.batch_year, p.amount, p.method, p.reference, p.paid_at,
            to_char((p.paid_at at time zone $1)::date, 'YYYY-MM-DD') as business_day, p.received_by, r.display_name as cashier,
            p.reversed_at, v.display_name as reversed_by_name, p.reason
     ${from} ${filter} order by ${sorting(q, COLLECTION_SORTS, "paid", "p.id")} limit ${pageSize} offset ${offset}`,
    params,
  );
  const items = rows.map((r) => ({
    id: r.id,
    orderId: r.order_id,
    number: r.number,
    attendee: { name: displayName(r), batch: r.batch_year },
    amount: centavos(r.amount),
    method: r.method,
    reference: r.reference ?? undefined,
    paidAt: new Date(r.paid_at).toISOString(),
    businessDay: r.business_day,
    receivedBy: { id: r.received_by, name: r.cashier },
    reversedAt: r.reversed_at ? new Date(r.reversed_at).toISOString() : undefined,
    reversedBy: r.reversed_by_name ?? undefined,
    reason: r.reason ?? undefined,
  }));
  return { status: 200, body: { items, total, page, pageSize } };
};

interface MethodTotals {
  gross: number;
  reversed: number;
  net: number;
  count: number;
}

const empty = (): MethodTotals => ({ gross: 0, reversed: 0, net: 0, count: 0 });

/**
 * Totals for one Manila business day. Gross counts payments made that day; reversals count on the day
 * they were posted, so a later reversal shows on its own day and the original day stays as it was.
 */
async function dayTotals(scope: Scope, zone: string, day: string, cashier?: string) {
  const params: unknown[] = [zone, day];
  if (cashier) params.push(cashier);
  return scope.tx.query<{ cashier: string; name: string; method: string; gross: string | number; reversed: string | number; count: number }>(
    `select p.received_by as cashier, s.display_name as name, p.method,
            coalesce(sum(p.amount) filter (where (p.paid_at at time zone $1)::date = $2::date), 0) as gross,
            coalesce(sum(p.amount) filter (where p.reversed_at is not null and (p.reversed_at at time zone $1)::date = $2::date), 0) as reversed,
            (count(*) filter (where (p.paid_at at time zone $1)::date = $2::date))::int as count
     from spct_private.payments p join spct_private.staff s on s.id = p.received_by
     where ((p.paid_at at time zone $1)::date = $2::date or (p.reversed_at at time zone $1)::date = $2::date)
       ${cashier ? "and p.received_by = $3" : ""}
     group by p.received_by, s.display_name, p.method`,
    params,
  );
}

/** Physical cash expected from one cashier for one day: cash taken minus cash reversals posted that day. */
async function expectedCash(scope: Scope, zone: string, day: string, cashier: string) {
  const rows = await dayTotals(scope, zone, day, cashier);
  return rows.filter((r) => r.method === "cash").reduce((t, r) => t + centavos(r.gross) - centavos(r.reversed), 0);
}

async function today(scope: Scope, zone: string, now: Date) {
  const row = await one<{ day: string }>(scope.tx, "select to_char(($1::timestamptz at time zone $2)::date, 'YYYY-MM-DD') as day", [now.toISOString(), zone]);
  return row!.day;
}

/** The daily reconciliation worksheet: totals by method and, per cashier, expected and counted cash. */
export const collectionsSummary: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  const cashier = collectionScope(staff, req.query.get("cashierId"));
  const event = await loadEvent(scope);
  const asked = req.query.get("day") ?? "";
  const day = isDay(asked) ? asked : await today(scope, event.zone, ctx.now());
  const rows = await dayTotals(scope, event.zone, day, cashier);
  const methods = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, empty()])) as Record<string, MethodTotals>;
  const people = new Map<string, { id: string; name: string; cash: MethodTotals; other: MethodTotals; counts: unknown[] }>();
  for (const r of rows) {
    const gross = centavos(r.gross);
    const reversed = centavos(r.reversed);
    for (const t of [methods[r.method]]) {
      t.gross += gross;
      t.reversed += reversed;
      t.net += gross - reversed;
      t.count += r.count;
    }
    const person = people.get(r.cashier) ?? { id: r.cashier, name: r.name, cash: empty(), other: empty(), counts: [] };
    const bucket = r.method === "cash" ? person.cash : person.other;
    bucket.gross += gross;
    bucket.reversed += reversed;
    bucket.net += gross - reversed;
    bucket.count += r.count;
    people.set(r.cashier, person);
  }
  const counts = await scope.tx.query<{
    id: string; cashier_id: string; cashier: string; expected: string | number; counted: string | number; note: string | null; recorded_by: string; created_at: string;
  }>(
    `select c.id, c.cashier_id, s.display_name as cashier, c.expected, c.counted, c.note, r.display_name as recorded_by, c.created_at
     from spct_private.cash_counts c join spct_private.staff s on s.id = c.cashier_id join spct_private.staff r on r.id = c.staff_id
     where c.business_day = $1::date ${cashier ? "and c.cashier_id = $2" : ""} order by c.created_at desc, c.id desc`,
    cashier ? [day, cashier] : [day],
  );
  for (const c of counts) {
    const person = people.get(c.cashier_id) ?? { id: c.cashier_id, name: c.cashier, cash: empty(), other: empty(), counts: [] };
    const expected = centavos(c.expected);
    const counted = centavos(c.counted);
    // Every count is kept; the newest is listed first and corrections are simply later counts.
    person.counts.push({ id: c.id, expected, counted, variance: counted - expected, note: c.note ?? undefined, recordedBy: c.recorded_by, at: new Date(c.created_at).toISOString() });
    people.set(c.cashier_id, person);
  }
  const totals = Object.values(methods).reduce((t, m) => ({ gross: t.gross + m.gross, reversed: t.reversed + m.reversed, net: t.net + m.net, count: t.count + m.count }), empty());
  return {
    status: 200,
    body: result({ day, zone: event.zone, methods, totals, cashiers: [...people.values()].sort((a, b) => a.name.localeCompare(b.name)) }),
  };
};

/** A physical cash count for one cashier and day. The expected amount is computed here, never sent. */
export const recordCashCount: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "pay");
  const f = new Fields();
  const o = object(req.body, "", ["day", "counted", "note", "cashierId"], f);
  const day = typeof o.day === "string" && isDay(o.day) ? o.day : (f.add("day", "Choose the payment day."), "");
  const counted = integer(o.counted, "counted", f, { required: true, min: 0, max: 10_000_000_000 });
  const note = text(o.note, "note", f, { max: 500 });
  if (o.cashierId !== undefined && !isUuid(o.cashierId)) f.add("cashierId", "Unknown cashier.");
  f.throwIfAny();
  const cashier = collectionScope(staff, (o.cashierId as string | undefined) ?? staff.staffId) ?? staff.staffId;
  const event = await loadEvent(scope);
  if (day > (await today(scope, event.zone, ctx.now()))) {
    f.add("day", "That day hasn’t happened yet.");
    f.throwIfAny();
  }
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const expected = await expectedCash(scope, event.zone, day, cashier);
    if (counted !== expected && !note) {
      f.add("note", `The count differs from the expected ${peso(expected)}. Explain the difference.`);
      f.throwIfAny();
    }
    const id = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.cash_counts (event_id, id, cashier_id, business_day, expected, counted, note, staff_id, created_at)
       values ($1, $2, $3, $4::date, $5, $6, $7, $8, $9)`,
      [scope.eventId, id, cashier, day, expected, counted, note ?? null, staff.staffId, ctx.now().toISOString()],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "cash.counted", targetType: "cash_count", targetId: id,
      details: { cashier, day, expected, counted, variance: counted! - expected },
    });
    return { status: 200, body: result({ day, expected, counted, variance: counted! - expected }, { id }) };
  });
};
