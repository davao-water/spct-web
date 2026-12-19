import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, notFound } from "../errors.ts";
import { loadEvent, PAYMENT_METHODS, paymentMethods, type PaymentMethod } from "../event.ts";
import { once } from "../idempotency.ts";
import {
  bumpOrder, centavos, checkVersion, isUniqueViolation, lockOrder, movement, normalizeReference, orderStatus, orderSummaries,
  parseOrder, peso, reserveOrder,
} from "../merch.ts";
import { isDay, paging, sorting } from "../paging.ts";
import { displayName, findPassHolder } from "../people.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { Fields, integer, isUuid, object, reason, text } from "../validate.ts";
import { requireGroup } from "./mine.ts";
import { result, type Handler } from "./types.ts";

const actorOf = (staffId: string) => `staff:${staffId}`;

/** An organizer reserves merchandise for one person in their own group. */
export const placeOrder: Handler = async (scope, ctx, req) => {
  const { groupId } = await requireGroup(scope, ctx);
  const input = parseOrder(req.body);
  const event = await loadEvent(scope);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `group:${groupId}` }, req.body, async () => {
    const order = await reserveOrder(scope, ctx, event, input, { groupId });
    return { status: 200, body: result({ number: order.number, total: order.total, payment: "unpaid" }, { id: order.id, version: order.version, status: "reserved" }) };
  });
};

/** A cashier or administrator reserves merchandise for an attendee at the desk. */
export const createOrder: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "create");
  const input = parseOrder(req.body);
  const event = await loadEvent(scope);
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const order = await reserveOrder(scope, ctx, event, input, { staffId: staff.staffId });
    return { status: 200, body: result({ number: order.number, total: order.total, payment: "unpaid" }, { id: order.id, version: order.version, status: "reserved" }) };
  });
};

const ORDER_SORTS: Record<string, string> = {
  created: "o.created_at",
  number: "o.number",
  total: "o.total",
  name: "a.last_name, a.first_name",
  batch: "a.batch_year",
};

const STATUS_FILTERS: Record<string, string> = {
  unpaid: "v.payment = 'unpaid'",
  paid: "v.payment = 'paid'",
  cancelled: "v.payment = 'cancelled'",
  unclaimed: "v.pickup in ('unclaimed', 'ready')",
  ready: "v.pickup = 'ready'",
  partial: "v.pickup = 'partial'",
  claimed: "v.pickup = 'claimed'",
};

export const listOrders: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "orders");
  const q = req.query;
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace("?", `$${params.length}`));
  };
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    where.push(`(o.number ilike $${params.length} or (a.first_name || ' ' || a.last_name) ilike $${params.length})`);
  }
  const batch = Number.parseInt(q.get("batch") ?? "", 10);
  if (Number.isInteger(batch)) add("a.batch_year = ?", batch);
  const status = STATUS_FILTERS[q.get("status") ?? ""];
  if (status) where.push(status);
  // Only well-formed dates reach the cast; anything else is ignored rather than failing the list.
  if (isDay(q.get("from") ?? "")) add("(o.created_at at time zone e.zone)::date >= ?::date", q.get("from"));
  if (isDay(q.get("through") ?? "")) add("(o.created_at at time zone e.zone)::date <= ?::date", q.get("through"));
  const { page, pageSize, offset } = paging(q);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const from = `from spct_private.orders o
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.v_order_status v on v.order_id = o.id
     join spct_private.events e on e.id = o.event_id`;
  const [{ total }] = await scope.tx.query<{ total: number }>(`select count(*)::int as total ${from} ${filter}`, params);
  const rows = await scope.tx.query<{ id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; paid_at: string | null; received_by: string | null; cashier: string | null }>(
    `select o.id, a.first_name, a.last_name, a.suffix, a.batch_year, v.paid_at, v.received_by, s.display_name as cashier
     ${from} left join spct_private.staff s on s.id = v.received_by
     ${filter} order by ${sorting(q, ORDER_SORTS, "created", "o.id")} limit ${pageSize} offset ${offset}`,
    params,
  );
  const summaries = new Map((await orderSummaries(scope, rows.map((r) => r.id))).map((o) => [o.id, o]));
  const items = rows.map((r) => ({
    ...summaries.get(r.id)!,
    attendee: { id: summaries.get(r.id)!.attendeeId, name: displayName(r), batch: r.batch_year },
    paidAt: r.paid_at ? new Date(r.paid_at).toISOString() : undefined,
    receivedBy: r.cashier ?? undefined,
  }));
  return { status: 200, body: { items, total, page, pageSize } };
};

/** One order with its whole history: who took the money, who handed over what, and every correction. */
async function orderDetail(scope: Scope, id: string) {
  const [summary] = await orderSummaries(scope, [id]);
  if (!summary) throw notFound("That order doesn’t exist.");
  const head = await one<{
    first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string; reference: string;
    created_by: string | null; ready_at: string | null; ready_by: string | null; cancelled_at: string | null; cancelled_by: string | null; reason: string | null;
  }>(
    scope.tx,
    `select a.first_name, a.last_name, a.suffix, a.batch_year, a.status, g.reference,
            cs.display_name as created_by, o.ready_at, rs.display_name as ready_by, o.cancelled_at, xs.display_name as cancelled_by, o.reason
     from spct_private.orders o
     join spct_private.attendees a on a.id = o.attendee_id
     join spct_private.registration_groups g on g.id = a.group_id
     left join spct_private.staff cs on cs.id = o.staff_id
     left join spct_private.staff rs on rs.id = o.ready_by
     left join spct_private.staff xs on xs.id = o.cancelled_by
     where o.id = $1`,
    [id],
  );
  const payments = await scope.tx.query<{
    id: string; amount: string | number; method: string; reference: string | null; paid_at: string; received_by: string;
    reversed_at: string | null; reversed_by: string | null; reason: string | null;
  }>(
    `select p.id, p.amount, p.method, p.reference, p.paid_at, r.display_name as received_by, p.reversed_at, v.display_name as reversed_by, p.reason
     from spct_private.payments p join spct_private.staff r on r.id = p.received_by left join spct_private.staff v on v.id = p.reversed_by
     where p.order_id = $1 order by p.paid_at, p.id`,
    [id],
  );
  const releases = await scope.tx.query<{
    id: string; received_by: string; released_by: string; released_at: string; undo_at: string | null; undo_by: string | null; reason: string | null;
  }>(
    `select r.id, r.received_by, s.display_name as released_by, r.released_at, r.undo_at, u.display_name as undo_by, r.reason
     from spct_private.releases r join spct_private.staff s on s.id = r.released_by left join spct_private.staff u on u.id = r.undo_by
     where r.order_id = $1 order by r.released_at, r.id`,
    [id],
  );
  const releaseLines = await scope.tx.query<{ release_id: string; allocation_id: string; qty: number }>(
    "select release_id, allocation_id, qty from spct_private.release_lines where order_id = $1",
    [id],
  );
  const partLabel = new Map(summary.lines.flatMap((l) => l.parts.map((p) => [p.allocationId, p.label])));
  const iso = (v: string | null) => (v ? new Date(v).toISOString() : undefined);
  return {
    ...summary,
    attendee: { id: summary.attendeeId, name: displayName(head!), batch: head!.batch_year, status: head!.status, reference: head!.reference },
    createdBy: head!.created_by ?? undefined,
    readyAt: iso(head!.ready_at),
    readyBy: head!.ready_by ?? undefined,
    cancelledAt: iso(head!.cancelled_at),
    cancelledBy: head!.cancelled_by ?? undefined,
    cancelReason: head!.reason ?? undefined,
    payments: payments.map((p) => ({
      id: p.id, amount: centavos(p.amount), method: p.method, reference: p.reference ?? undefined, paidAt: iso(p.paid_at), receivedBy: p.received_by,
      reversedAt: iso(p.reversed_at), reversedBy: p.reversed_by ?? undefined, reason: p.reason ?? undefined,
    })),
    releases: releases.map((r) => ({
      id: r.id, recipient: r.received_by, releasedBy: r.released_by, releasedAt: iso(r.released_at),
      undoAt: iso(r.undo_at), undoBy: r.undo_by ?? undefined, reason: r.reason ?? undefined,
      lines: releaseLines.filter((l) => l.release_id === r.id).map((l) => ({ allocationId: l.allocation_id, label: partLabel.get(l.allocation_id) ?? "", qty: l.qty })),
    })),
  };
}

export const getOrder: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "orders");
  if (!isUuid(req.params.id)) throw notFound();
  const detail = await orderDetail(scope, req.params.id);
  return { status: 200, body: result(detail, { id: detail.id, version: detail.version, status: detail.payment }) };
};

/** Active attendees by name or registration reference, for taking an order at the desk. */
export const findBuyers: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "create", "orders");
  const search = req.query.get("q")?.trim() ?? "";
  if (search.length < 2) return { status: 200, body: { items: [], total: 0, page: 1, pageSize: 10 } };
  const rows = await scope.tx.query<{ id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string; reference: string; orders: number }>(
    `select a.id, a.first_name, a.last_name, a.suffix, a.batch_year, a.status, g.reference,
            (select count(*)::int from spct_private.orders o where o.attendee_id = a.id and o.cancelled_at is null) as orders
     from spct_private.attendees a join spct_private.registration_groups g on g.id = a.group_id
     where a.status in ('active', 'review')
       and ((a.first_name || ' ' || a.last_name) ilike $1 or g.reference ilike $1)
     order by a.last_name, a.first_name, a.id limit 10`,
    [`%${search}%`],
  );
  const items = rows.map((r) => ({ id: r.id, name: displayName(r), batch: r.batch_year, status: r.status, reference: r.reference, orders: r.orders }));
  return { status: 200, body: { items, total: items.length, page: 1, pageSize: 10 } };
};

/** A scanned pass at the merchandise desk: the person and their orders, without checking them in. */
export const lookupPass: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "orders", "create");
  const f = new Fields();
  const o = object(req.body, "", ["token"], f);
  const token = text(o.token, "token", f, { required: true, max: 200, label: "the pass" });
  f.throwIfAny();
  const holder = await findPassHolder(scope, ctx, token!);
  if (!holder) throw conflict("pass_unknown", "That pass isn’t from this event.");
  if (holder.revoked_at) throw conflict("pass_revoked", "This QR was replaced by a newer pass. Find the person by name.");
  const person = await one<{ id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string }>(
    scope.tx,
    "select id, first_name, last_name, suffix, batch_year, status from spct_private.attendees where id = $1",
    [holder.attendee_id],
  );
  const ids = (await scope.tx.query<{ id: string }>("select id from spct_private.orders where attendee_id = $1", [holder.attendee_id])).map((r) => r.id);
  return {
    status: 200,
    body: result({ attendee: { id: person!.id, name: displayName(person!), batch: person!.batch_year, status: person!.status }, orders: await orderSummaries(scope, ids) }),
  };
};

/** An unpaid order is cancelled by releasing each reservation, with the reason kept. */
export const cancelOrder: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "create");
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const order = await lockOrder(scope, req.params.id);
    checkVersion(ctx, order.version);
    if (order.cancelled_at) throw conflict("order_cancelled", "This order is already cancelled.");
    if (order.payment_id) throw conflict("order_paid", "Reverse the payment before cancelling this order.");
    const now = ctx.now().toISOString();
    const held = await scope.tx.query<{ sku_id: string; qty: number }>(
      "select sku_id, sum(qty - released)::int as qty from spct_private.allocations where order_id = $1 group by sku_id order by sku_id",
      [order.id],
    );
    for (const h of held) {
      await scope.tx.query("select id from spct_private.skus where id = $1 for update", [h.sku_id]);
      await scope.tx.query("update spct_private.skus set reserved = reserved - $2, version = version + 1 where id = $1", [h.sku_id, h.qty]);
      await movement(scope, { skuId: h.sku_id, orderId: order.id, hand: 0, reserved: -h.qty, reason: `Cancelled ${order.number}: ${why}`, staffId: staff.staffId, at: now });
    }
    await scope.tx.query("update spct_private.orders set cancelled_at = $2, cancelled_by = $3, reason = $4 where id = $1", [order.id, now, staff.staffId, why]);
    const version = await bumpOrder(scope, order.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "order.cancelled", targetType: "order", targetId: order.id, details: { number: order.number, reason: why } });
    return { status: 200, body: result({ number: order.number, payment: "cancelled" }, { id: order.id, version, status: "cancelled" }) };
  });
};

function parsePayment(body: unknown, enabled: PaymentMethod[]) {
  const f = new Fields();
  const o = object(body, "", ["method", "reference", "amount"], f);
  const method = o.method as PaymentMethod;
  if (!PAYMENT_METHODS.includes(method)) f.add("method", "Choose cash, GCash or bank transfer.");
  else if (!enabled.includes(method)) f.add("method", "That payment method isn’t enabled for this event.");
  const raw = text(o.reference, "reference", f, { max: 80 });
  const reference = raw ? normalizeReference(raw) : undefined;
  if (method && method !== "cash" && !reference) f.add("reference", "Enter the transfer reference.");
  const amount = integer(o.amount, "amount", f, { required: true, min: 1 });
  f.throwIfAny();
  return { method, reference: method === "cash" ? reference ?? null : reference!, amount: amount! };
}

/** Exactly one full payment, received offline, against an active unpaid order. */
export const recordPayment: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "pay");
  const event = await loadEvent(scope);
  const pay = parsePayment(req.body, paymentMethods(event));
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const order = await lockOrder(scope, req.params.id);
    checkVersion(ctx, order.version);
    if (order.cancelled_at) throw conflict("order_cancelled", "This order is cancelled.");
    if (order.payment_id) throw conflict("already_paid", "This order is already paid.");
    if (pay.amount !== order.total) {
      const message = `Record the full amount, ${peso(order.total)}. Partial and extra payments aren’t accepted.`;
      throw new ApiError(422, "amount_mismatch", message, { amount: message });
    }
    if (pay.reference && pay.method !== "cash") {
      const used = await one<{ id: string }>(
        scope.tx,
        "select id from spct_private.payments where method = $1 and reference = $2 and reversed_at is null",
        [pay.method, pay.reference],
      );
      if (used) throw conflict("duplicate_reference", "That reference is already recorded for another payment.");
    }
    const id = crypto.randomUUID();
    const now = ctx.now().toISOString();
    try {
      await scope.tx.query(
        `insert into spct_private.payments (event_id, id, order_id, amount, method, reference, paid_at, received_by, created_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $7)`,
        [scope.eventId, id, order.id, order.total, pay.method, pay.reference, now, staff.staffId],
      );
    } catch (e) {
      // A concurrent payment or reference got in first; the partial unique indexes decide.
      if (isUniqueViolation(e)) throw conflict("already_paid", "This order or reference was just recorded by someone else.");
      throw e;
    }
    const version = await bumpOrder(scope, order.id);
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "payment.recorded", targetType: "payment", targetId: id,
      details: { order: order.number, amount: order.total, method: pay.method, reference: pay.reference },
    });
    return { status: 200, body: result({ paymentId: id, number: order.number, amount: order.total, payment: "paid", pickup: "unclaimed" }, { id: order.id, version, status: "paid" }) };
  });
};

/** A recorded payment taken back: authorized, with a reason, and only while nothing is handed over. Goods stay reserved. */
export const reversePayment: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "reverse");
  const why = reason(req.body);
  if (!isUuid(req.params.id)) throw notFound();
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const pay = await one<{ order_id: string }>(scope.tx, "select order_id from spct_private.payments where id = $1", [req.params.id]);
    if (!pay) throw notFound("That payment doesn’t exist.");
    const order = await lockOrder(scope, pay.order_id);
    checkVersion(ctx, order.version);
    if (order.payment_id !== req.params.id) throw conflict("already_reversed", "This payment is already reversed.");
    const out = await one<{ n: number }>(scope.tx, "select coalesce(sum(released), 0)::int as n from spct_private.allocations where order_id = $1", [order.id]);
    if (out!.n > 0) throw conflict("items_released", "Items from this order were handed over. Record their return first.");
    const now = ctx.now().toISOString();
    await scope.tx.query("update spct_private.payments set reversed_at = $2, reversed_by = $3, reason = $4 where id = $1", [req.params.id, now, staff.staffId, why]);
    await scope.tx.query("update spct_private.orders set ready_at = null, ready_by = null where id = $1", [order.id]);
    const version = await bumpOrder(scope, order.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "payment.reversed", targetType: "payment", targetId: req.params.id, details: { order: order.number, reason: why } });
    return { status: 200, body: result({ number: order.number, payment: "unpaid" }, { id: order.id, version, status: "unpaid" }) };
  });
};

export const markReady: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "release");
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body ?? null, async () => {
    const order = await lockOrder(scope, req.params.id);
    checkVersion(ctx, order.version);
    if (order.cancelled_at) throw conflict("order_cancelled", "This order is cancelled.");
    if (!order.payment_id) throw conflict("not_paid", "Only a paid order can be prepared for pickup.");
    if (order.ready_at) throw conflict("already_ready", "This order is already ready for pickup.");
    await scope.tx.query("update spct_private.orders set ready_at = $2, ready_by = $3 where id = $1", [order.id, ctx.now().toISOString(), staff.staffId]);
    const version = await bumpOrder(scope, order.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "order.ready", targetType: "order", targetId: order.id, details: { number: order.number } });
    const status = await orderStatus(scope, order.id);
    return { status: 200, body: result({ number: order.number, ...status }, { id: order.id, version, status: status.pickup ?? "ready" }) };
  });
};

function parseRelease(body: unknown) {
  const f = new Fields();
  const o = object(body, "", ["recipient", "parts"], f);
  const recipient = text(o.recipient, "recipient", f, { required: true, max: 120, label: "who received the items" });
  const parts = new Map<string, number>();
  if (!Array.isArray(o.parts) || o.parts.length < 1 || o.parts.length > 100) {
    f.add("parts", "Choose at least one item to hand over.");
  } else {
    o.parts.forEach((raw, i) => {
      const p = object(raw, `parts.${i}`, ["allocationId", "quantity"], f);
      const quantity = integer(p.quantity, `parts.${i}.quantity`, f, { required: true, min: 1, max: 1000 });
      if (!isUuid(p.allocationId)) return f.add(`parts.${i}.allocationId`, "Unknown item.");
      // Repeated components are consolidated before the counts are checked.
      if (quantity) parts.set(p.allocationId, (parts.get(p.allocationId) ?? 0) + quantity);
    });
  }
  f.throwIfAny();
  return { recipient: recipient!, parts };
}

/**
 * A handover to the verified buyer or their representative. Each unit leaves both on-hand and reserved,
 * counts as released on its allocation, and is written to the stock ledger.
 */
export const handover: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "release");
  const input = parseRelease(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const order = await lockOrder(scope, req.params.id);
    checkVersion(ctx, order.version);
    if (order.cancelled_at) throw conflict("order_cancelled", "This order is cancelled.");
    if (!order.payment_id) throw conflict("not_paid", "This order isn’t paid.");
    if (!order.ready_at) throw conflict("not_ready", "Mark the order ready before handing items over.");
    const ids = [...input.parts.keys()].sort();
    const allocations = await scope.tx.query<{ id: string; sku_id: string; qty: number; released: number }>(
      "select id, sku_id, qty, released from spct_private.allocations where order_id = $1 and id = any($2::uuid[]) order by id for update",
      [order.id, ids],
    );
    if (allocations.length !== ids.length) throw new ApiError(422, "invalid", "Some items aren’t part of this order.", { parts: "Some items aren’t part of this order." });
    const over = allocations.filter((a) => input.parts.get(a.id)! > a.qty - a.released);
    if (over.length) throw new ApiError(422, "invalid", "That’s more than is left to hand over.", { parts: "That’s more than is left to hand over." });

    // Strictly after the previous handover, so "the latest release" is always well defined.
    const last = await one<{ at: string | null }>(scope.tx, "select max(released_at) as at from spct_private.releases where order_id = $1", [order.id]);
    const nowMs = ctx.now().getTime();
    const at = new Date(last?.at ? Math.max(nowMs, Date.parse(last.at) + 1) : nowMs).toISOString();
    const releaseId = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.releases (event_id, id, order_id, received_by, released_by, released_at) values ($1, $2, $3, $4, $5, $6)`,
      [scope.eventId, releaseId, order.id, input.recipient, staff.staffId, at],
    );
    const bySku = new Map<string, number>();
    for (const a of allocations) {
      const qty = input.parts.get(a.id)!;
      await scope.tx.query("update spct_private.allocations set released = released + $2 where id = $1", [a.id, qty]);
      await scope.tx.query(
        "insert into spct_private.release_lines (event_id, id, order_id, release_id, allocation_id, qty) values ($1, $2, $3, $4, $5, $6)",
        [scope.eventId, crypto.randomUUID(), order.id, releaseId, a.id, qty],
      );
      bySku.set(a.sku_id, (bySku.get(a.sku_id) ?? 0) + qty);
    }
    for (const [skuId, qty] of [...bySku].sort(([a], [b]) => (a < b ? -1 : 1))) {
      await scope.tx.query("select id from spct_private.skus where id = $1 for update", [skuId]);
      await scope.tx.query("update spct_private.skus set on_hand = on_hand - $2, reserved = reserved - $2, version = version + 1 where id = $1", [skuId, qty]);
      await movement(scope, { skuId, orderId: order.id, hand: -qty, reserved: -qty, reason: `Released for ${order.number}`, staffId: staff.staffId, at });
    }
    const version = await bumpOrder(scope, order.id);
    const status = await orderStatus(scope, order.id);
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "order.released", targetType: "release", targetId: releaseId,
      details: { order: order.number, recipient: input.recipient, units: [...input.parts.values()].reduce((t, n) => t + n, 0), pickup: status.pickup },
    });
    return { status: 200, body: result({ releaseId, number: order.number, ...status }, { id: order.id, version, status: status.pickup ?? "" }) };
  });
};

/** The latest handover taken back after the goods physically return. The original evidence stays. */
export const undoRelease: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "return");
  const why = reason(req.body);
  if (!isUuid(req.params.id)) throw notFound();
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const found = await one<{ order_id: string }>(scope.tx, "select order_id from spct_private.releases where id = $1", [req.params.id]);
    if (!found) throw notFound("That handover doesn’t exist.");
    const order = await lockOrder(scope, found.order_id);
    checkVersion(ctx, order.version);
    const latest = await one<{ id: string }>(
      scope.tx,
      "select id from spct_private.releases where order_id = $1 and undo_at is null order by released_at desc, id desc limit 1",
      [order.id],
    );
    if (!latest) throw conflict("already_undone", "This handover was already taken back.");
    if (latest.id !== req.params.id) throw conflict("not_latest", "Only the latest handover can be taken back.");
    const lines = await scope.tx.query<{ allocation_id: string; qty: number; sku_id: string }>(
      `select l.allocation_id, l.qty, a.sku_id from spct_private.release_lines l join spct_private.allocations a on a.id = l.allocation_id
       where l.release_id = $1 order by l.allocation_id`,
      [req.params.id],
    );
    await scope.tx.query("select id from spct_private.allocations where id = any($1::uuid[]) order by id for update", [lines.map((l) => l.allocation_id)]);
    const now = ctx.now().toISOString();
    const bySku = new Map<string, number>();
    for (const l of lines) {
      await scope.tx.query("update spct_private.allocations set released = released - $2 where id = $1", [l.allocation_id, l.qty]);
      bySku.set(l.sku_id, (bySku.get(l.sku_id) ?? 0) + l.qty);
    }
    for (const [skuId, qty] of [...bySku].sort(([a], [b]) => (a < b ? -1 : 1))) {
      await scope.tx.query("select id from spct_private.skus where id = $1 for update", [skuId]);
      await scope.tx.query("update spct_private.skus set on_hand = on_hand + $2, reserved = reserved + $2, version = version + 1 where id = $1", [skuId, qty]);
      await movement(scope, { skuId, orderId: order.id, hand: qty, reserved: qty, reason: `Returned to ${order.number}: ${why}`, staffId: staff.staffId, at: now });
    }
    await scope.tx.query("update spct_private.releases set undo_at = $2, undo_by = $3, reason = $4 where id = $1", [req.params.id, now, staff.staffId, why]);
    const version = await bumpOrder(scope, order.id);
    const status = await orderStatus(scope, order.id);
    await audit(scope, ctx, { staffId: staff.staffId, action: "order.release_undone", targetType: "release", targetId: req.params.id, details: { order: order.number, reason: why } });
    return { status: 200, body: result({ number: order.number, ...status }, { id: order.id, version, status: status.pickup ?? "" }) };
  });
};

