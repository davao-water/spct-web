import { audit } from "./audit.ts";
import type { Ctx } from "./context.ts";
import { randomReference } from "./crypto.ts";
import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { ApiError, conflict, isUniqueViolation, notFound } from "./errors.ts";
import type { EventRow } from "./event.ts";
import { requireOpen } from "./event.ts";
import { Fields, integer, isUuid, object, uuid } from "./validate.ts";

// Money is integer centavos throughout. Postgres bigint may arrive as a string or BigInt: always pass it through Number.
export const centavos = (v: unknown) => Number(v ?? 0);
export const peso = (c: number) => `₱${(c / 100).toLocaleString("en-US", { minimumFractionDigits: c % 100 ? 2 : 0 })}`;

/** "Cotton T-shirt · M", or just the product name for a one-variant item. */
export const skuLabel = (product: string, variant: string) => (variant === "Standard" ? product : `${product} · ${variant}`);

export interface OrderItem {
  productId: string;
  quantity: number;
  skuIds: string[];
}

export interface OrderInput {
  attendeeId: string;
  items: OrderItem[];
  quotedTotal: number;
}

const MAX_UNITS_PER_LINE = 20;

/** The Order body: shape only. Products, sizes, prices and stock are checked against the database in `reserveOrder`. */
export function parseOrder(body: unknown): OrderInput {
  const f = new Fields();
  const o = object(body, "", ["attendeeId", "items", "quotedTotal"], f);
  const attendeeId = uuid(o.attendeeId, "attendeeId", f);
  const quotedTotal = integer(o.quotedTotal, "quotedTotal", f, { required: true, min: 1 });
  const items: OrderItem[] = [];
  if (!Array.isArray(o.items) || o.items.length < 1 || o.items.length > 100) {
    f.add("items", "Add at least one item.");
  } else {
    const seen = new Set<string>();
    o.items.forEach((raw, i) => {
      const it = object(raw, `items.${i}`, ["productId", "quantity", "skuIds"], f);
      const productId = uuid(it.productId, `items.${i}.productId`, f);
      const quantity = integer(it.quantity, `items.${i}.quantity`, f, { required: true, min: 1, max: MAX_UNITS_PER_LINE });
      const skuIds = Array.isArray(it.skuIds) && it.skuIds.length >= 1 && it.skuIds.length <= 100 && it.skuIds.every(isUuid)
        ? (it.skuIds as string[])
        : (f.add(`items.${i}.skuIds`, "Choose a size or option."), []);
      if (!productId || quantity === undefined || !skuIds.length) return;
      // The same product and sizes twice would make two allocations for one thing: change the quantity instead.
      const key = `${productId}|${[...skuIds].sort().join(",")}`;
      if (seen.has(key)) f.add(`items.${i}`, "This item is already in the order. Change its quantity instead.");
      seen.add(key);
      items.push({ productId, quantity, skuIds });
    });
  }
  f.throwIfAny();
  return { attendeeId: attendeeId!, items, quotedTotal: quotedTotal! };
}

interface ProductRow {
  id: string;
  name: string;
  price: string | number;
  listed: boolean;
}

interface Component {
  productId: string;
  name: string;
  qty: number;
}

interface PlannedLine {
  product: ProductRow;
  quantity: number;
  unitPrice: number;
  label: string;
  allocations: Array<{ skuId: string; qty: number }>;
}

const ORDER_PREFIX = "ORD-";

/**
 * One attendee's order, reserved atomically: resolve bundles server-side, check one compatible
 * variant per component, compare the quote, lock every SKU in ascending id order, check free stock,
 * then write the order, price snapshots, allocations, reservations and stock movements. Any failure
 * throws and the whole transaction rolls back, so no component stock is ever lost.
 */
export async function reserveOrder(
  scope: Scope,
  ctx: Ctx,
  event: EventRow,
  input: OrderInput,
  actor: { staffId?: string; groupId?: string },
): Promise<{ id: string; number: string; total: number; version: number }> {
  requireOpen(event, "sales", ctx.now());
  const attendee = await one<{ id: string; status: string; group_id: string }>(
    scope.tx,
    "select id, status, group_id from spct_private.attendees where id = $1",
    [input.attendeeId],
  );
  if (!attendee || (actor.groupId && attendee.group_id !== actor.groupId)) throw notFound("That attendee isn’t in this registration.");
  if (attendee.status !== "active") throw conflict("attendee_inactive", "Orders are only for active attendees.");

  const productIds = [...new Set(input.items.map((i) => i.productId))];
  const skuIds = [...new Set(input.items.flatMap((i) => i.skuIds))];
  const products = new Map(
    (await scope.tx.query<ProductRow>("select id, name, price, listed from spct_private.products where id = any($1::uuid[])", [productIds]))
      .map((p) => [p.id, p]),
  );
  const parts = await scope.tx.query<{ bundle_id: string; product_id: string; qty: number; name: string }>(
    `select bp.bundle_id, bp.product_id, bp.qty, p.name from spct_private.bundle_parts bp
     join spct_private.products p on p.id = bp.product_id where bp.bundle_id = any($1::uuid[]) order by p.code`,
    [productIds],
  );
  const skus = new Map(
    (await scope.tx.query<{ id: string; product_id: string; variant: string }>(
      "select id, product_id, variant from spct_private.skus where id = any($1::uuid[])",
      [skuIds],
    )).map((s) => [s.id, s]),
  );

  const f = new Fields();
  const lines: PlannedLine[] = [];
  input.items.forEach((item, i) => {
    const product = products.get(item.productId);
    if (!product || !product.listed) return f.add(`items.${i}.productId`, "That item isn’t available.");
    const bundle = parts.filter((p) => p.bundle_id === product.id);
    const components: Component[] = bundle.length
      ? bundle.map((p) => ({ productId: p.product_id, name: p.name, qty: p.qty }))
      : [{ productId: product.id, name: product.name, qty: 1 }];
    if (item.skuIds.length !== components.length) return f.add(`items.${i}.skuIds`, "Choose one option for each part.");
    // Each part takes exactly one of its own variants: a shirt size never lands on the umbrella.
    const matches = components.map((c) => item.skuIds.filter((id) => skus.get(id)?.product_id === c.productId));
    const missing = components.find((_, k) => matches[k].length === 0);
    const doubled = components.find((_, k) => matches[k].length > 1);
    if (missing || doubled) return f.add(`items.${i}.skuIds`, `Choose one option for ${(missing ?? doubled)!.name}.`);
    const allocations = components.map((c, k) => ({ skuId: matches[k][0], qty: c.qty * item.quantity }));
    const sizes = item.skuIds.map((id) => skus.get(id)!.variant).filter((v) => v !== "Standard");
    lines.push({
      product,
      quantity: item.quantity,
      unitPrice: centavos(product.price),
      label: sizes.length ? `${product.name} · ${sizes.join(", ")}` : product.name,
      allocations,
    });
  });
  f.throwIfAny();

  // A bundle has its own price, never the sum of its parts.
  const total = lines.reduce((t, l) => t + l.unitPrice * l.quantity, 0);
  if (total !== input.quotedTotal) throw conflict("price_changed", `Prices changed. The total is now ${peso(total)}.`);

  const need = new Map<string, number>();
  for (const l of lines) for (const a of l.allocations) need.set(a.skuId, (need.get(a.skuId) ?? 0) + a.qty);
  const locked = await scope.tx.query<{ id: string; on_hand: number; reserved: number; variant: string; name: string }>(
    `select s.id, s.on_hand, s.reserved, s.variant, p.name from spct_private.skus s
     join spct_private.products p on p.id = s.product_id
     where s.id = any($1::uuid[]) order by s.id for update of s`,
    [[...need.keys()].sort()],
  );
  const short = locked.filter((s) => s.on_hand - s.reserved < need.get(s.id)!);
  if (short.length) {
    throw conflict("out_of_stock", `Not enough left: ${short.map((s) => skuLabel(s.name, s.variant)).join(", ")}.`);
  }

  const now = ctx.now().toISOString();
  const id = crypto.randomUUID();
  let number = "";
  for (let attempt = 0; attempt < 5 && !number; attempt++) {
    const candidate = ORDER_PREFIX + randomReference(6);
    const row = await one<{ id: string }>(
      scope.tx,
      `insert into spct_private.orders (event_id, id, attendee_id, number, total, staff_id, created_at)
       values ($1, $2, $3, $4, $5, $6, $7) on conflict (event_id, number) do nothing returning id`,
      [scope.eventId, id, input.attendeeId, candidate, total, actor.staffId ?? null, now],
    );
    if (row) number = candidate;
  }
  if (!number) throw new Error("Could not allocate an order number.");

  for (const l of lines) {
    const lineId = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.order_lines (event_id, id, order_id, product_id, label, unit_price, qty) values ($1, $2, $3, $4, $5, $6, $7)`,
      [scope.eventId, lineId, id, l.product.id, l.label, l.unitPrice, l.quantity],
    );
    for (const a of l.allocations) {
      await scope.tx.query(
        `insert into spct_private.allocations (event_id, id, order_id, line_id, sku_id, qty) values ($1, $2, $3, $4, $5, $6)`,
        [scope.eventId, crypto.randomUUID(), id, lineId, a.skuId, a.qty],
      );
    }
  }
  for (const [skuId, qty] of [...need].sort(([a], [b]) => (a < b ? -1 : 1))) {
    await scope.tx.query("update spct_private.skus set reserved = reserved + $2, version = version + 1 where id = $1", [skuId, qty]);
    await movement(scope, { skuId, orderId: id, hand: 0, reserved: qty, reason: `Reserved for ${number}`, staffId: actor.staffId, at: now });
  }
  await audit(scope, ctx, {
    staffId: actor.staffId,
    groupId: actor.groupId,
    action: "order.created",
    targetType: "order",
    targetId: id,
    details: { number, total, lines: lines.map((l) => ({ label: l.label, qty: l.quantity, unitPrice: l.unitPrice })) },
  });
  return { id, number, total, version: 1 };
}

/** Every stock change, appended: on_hand and reserved can always be rebuilt from these. */
export async function movement(
  scope: Scope,
  m: { skuId: string; orderId?: string | null; hand: number; reserved: number; reason: string; staffId?: string | null; at: string },
) {
  await scope.tx.query(
    `insert into spct_private.stock_movements (event_id, id, sku_id, order_id, delta_hand, delta_reserved, reason, staff_id, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [scope.eventId, crypto.randomUUID(), m.skuId, m.orderId ?? null, m.hand, m.reserved, m.reason, m.staffId ?? null, m.at],
  );
}

export interface LockedOrder {
  id: string;
  attendee_id: string;
  number: string;
  total: number;
  ready_at: string | null;
  cancelled_at: string | null;
  version: number;
  /** The unreversed payment, if any. */
  payment_id: string | null;
}

/** Locks the order row first: every money and handover operation on one order is serialized here. */
export async function lockOrder(scope: Scope, id: string): Promise<LockedOrder> {
  if (!isUuid(id)) throw notFound();
  const row = await one<Omit<LockedOrder, "payment_id" | "total"> & { total: string | number }>(
    scope.tx,
    "select id, attendee_id, number, total, ready_at, cancelled_at, version from spct_private.orders where id = $1 for update",
    [id],
  );
  if (!row) throw notFound("That order doesn’t exist.");
  const payment = await one<{ id: string }>(
    scope.tx,
    "select id from spct_private.payments where order_id = $1 and reversed_at is null",
    [id],
  );
  return { ...row, total: centavos(row.total), payment_id: payment?.id ?? null };
}

/** If-Match carries the version the operator was looking at; a newer one means someone else acted first. */
export function checkVersion(ctx: Ctx, current: number) {
  if (ctx.ifMatch === undefined) throw new ApiError(428, "if_match_required", "Reload the record and try again.");
  const seen = Number(ctx.ifMatch.replace(/^W\//, "").replace(/"/g, "").trim());
  if (seen !== current) throw new ApiError(412, "stale", "This record changed since you opened it. Reload and try again.");
}

export async function bumpOrder(scope: Scope, id: string): Promise<number> {
  const row = await one<{ version: number }>(scope.tx, "update spct_private.orders set version = version + 1 where id = $1 returning version", [id]);
  return row!.version;
}

/** payment: unpaid, paid or cancelled. pickup: null until paid, then unclaimed, ready, partial or claimed. */
export async function orderStatus(scope: Scope, id: string) {
  const row = await one<{ payment: string; pickup: string | null }>(
    scope.tx,
    "select payment, pickup from spct_private.v_order_status where order_id = $1",
    [id],
  );
  return { payment: row?.payment ?? "unpaid", pickup: row?.pickup ?? null };
}

/** Normalized so "gc 123-45", "GC12345 " and "gc12345" are the same reference. */
export const normalizeReference = (value: string) => value.normalize("NFKC").replace(/[\s-]+/g, "").toUpperCase();

export { isUniqueViolation };

export interface OrderPart {
  allocationId: string;
  skuId: string;
  label: string;
  qty: number;
  released: number;
}

export interface OrderSummary {
  id: string;
  number: string;
  attendeeId: string;
  total: number;
  payment: string;
  pickup: string | null;
  ready: boolean;
  createdAt: string;
  version: number;
  lines: Array<{ id: string; label: string; quantity: number; unitPrice: number; parts: OrderPart[] }>;
}

/** Orders with their lines and components, in creation order. Ids must already be authorized. */
export async function orderSummaries(scope: Scope, orderIds: string[]): Promise<OrderSummary[]> {
  if (!orderIds.length) return [];
  const orders = await scope.tx.query<{
    id: string; number: string; attendee_id: string; total: string | number; ready_at: string | null; created_at: string; version: number;
    payment: string; pickup: string | null;
  }>(
    `select o.id, o.number, o.attendee_id, o.total, o.ready_at, o.created_at, o.version, v.payment, v.pickup
     from spct_private.orders o join spct_private.v_order_status v on v.order_id = o.id
     where o.id = any($1::uuid[]) order by o.created_at, o.id`,
    [orderIds],
  );
  const lines = await scope.tx.query<{ id: string; order_id: string; label: string; qty: number; unit_price: string | number }>(
    "select id, order_id, label, qty, unit_price from spct_private.order_lines where order_id = any($1::uuid[]) order by label, id",
    [orderIds],
  );
  const parts = await scope.tx.query<{ id: string; line_id: string; sku_id: string; qty: number; released: number; name: string; variant: string }>(
    `select a.id, a.line_id, a.sku_id, a.qty, a.released, p.name, s.variant from spct_private.allocations a
     join spct_private.skus s on s.id = a.sku_id join spct_private.products p on p.id = s.product_id
     where a.order_id = any($1::uuid[]) order by p.code, s.id`,
    [orderIds],
  );
  return orders.map((o) => ({
    id: o.id,
    number: o.number,
    attendeeId: o.attendee_id,
    total: centavos(o.total),
    payment: o.payment,
    pickup: o.pickup,
    ready: !!o.ready_at,
    createdAt: new Date(o.created_at).toISOString(),
    version: o.version,
    lines: lines.filter((l) => l.order_id === o.id).map((l) => ({
      id: l.id,
      label: l.label,
      quantity: l.qty,
      unitPrice: centavos(l.unit_price),
      parts: parts.filter((p) => p.line_id === l.id).map((p) => ({
        allocationId: p.id,
        skuId: p.sku_id,
        label: skuLabel(p.name, p.variant),
        qty: p.qty,
        released: p.released,
      })),
    })),
  }));
}
