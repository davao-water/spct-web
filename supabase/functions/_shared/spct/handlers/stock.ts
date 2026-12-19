import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, isUniqueViolation, notFound } from "../errors.ts";
import { isOpen, loadEvent, lowStock, paymentMethods } from "../event.ts";
import { once } from "../idempotency.ts";
import { centavos, checkVersion, movement, skuLabel } from "../merch.ts";
import { paging, sorting } from "../paging.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { boolean, Fields, integer, isUuid, object, text } from "../validate.ts";
import { result, type Handler } from "./types.ts";

interface ProductRow {
  id: string;
  code: string;
  name: string;
  category: string;
  price: string | number;
  listed: boolean;
  description: string | null;
  image_key: string | null;
  version: number;
}

/**
 * Products with their parts and variants. A one-variant item lists itself as its only part, so the
 * browser treats items and bundles the same: one variant choice per part.
 */
async function catalogRows(scope: Scope, opts: { listedOnly: boolean; low: number; exact: boolean }) {
  const products = await scope.tx.query<ProductRow>(
    `select id, code, name, category, price, listed, description, image_key, version from spct_private.products
     ${opts.listedOnly ? "where listed" : ""} order by code`,
  );
  const parts = await scope.tx.query<{ bundle_id: string; product_id: string; qty: number; name: string }>(
    `select bp.bundle_id, bp.product_id, bp.qty, p.name from spct_private.bundle_parts bp
     join spct_private.products p on p.id = bp.product_id order by p.code`,
  );
  const skus = await scope.tx.query<{ id: string; product_id: string; variant: string; on_hand: number; reserved: number }>(
    "select id, product_id, variant, on_hand, reserved from spct_private.skus order by id",
  );
  const variants = (productId: string) =>
    skus.filter((s) => s.product_id === productId).map((s) => {
      const free = s.on_hand - s.reserved;
      // The public sees only whether a size is available; exact counts are for staff.
      return opts.exact
        ? { skuId: s.id, label: s.variant, available: free > 0, low: free > 0 && free <= opts.low, free, onHand: s.on_hand, reserved: s.reserved }
        : { skuId: s.id, label: s.variant, available: free > 0, low: free > 0 && free <= opts.low };
    });
  return products.map((p) => {
    const bundle = parts.filter((x) => x.bundle_id === p.id);
    const options = (bundle.length ? bundle.map((x) => ({ productId: x.product_id, name: x.name, qty: x.qty })) : [{ productId: p.id, name: p.name, qty: 1 }])
      .map((o) => ({ ...o, variants: variants(o.productId) }));
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      category: p.category,
      price: centavos(p.price),
      description: p.description ?? undefined,
      image: p.image_key ?? undefined,
      kind: bundle.length ? "bundle" : "item",
      options,
      available: options.every((o) => o.variants.some((v) => v.available)),
      ...(opts.exact ? { listed: p.listed, version: p.version } : {}),
    };
  });
}

/** The public catalog: listed products, availability without counts, and whether ordering is open. */
export const catalog: Handler = async (scope, ctx) => {
  const event = await loadEvent(scope);
  const items = event.state === "live" ? await catalogRows(scope, { listedOnly: true, low: lowStock(event), exact: false }) : [];
  return {
    status: 200,
    body: result({ salesOpen: isOpen(event, "sales", ctx.now()), methods: paymentMethods(event), products: items }),
  };
};

/** Every product, listed or hidden, with exact stock: for the desk and the products tab. */
export const listProducts: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "orders", "stock");
  const event = await loadEvent(scope);
  const products = await catalogRows(scope, { listedOnly: false, low: lowStock(event), exact: true });
  return {
    status: 200,
    body: result({ salesOpen: isOpen(event, "sales", ctx.now()), methods: paymentMethods(event), lowStock: lowStock(event), products }),
  };
};

const VARIANT = /^[\p{L}\p{N} .+/-]{1,20}$/u;

function parseVariants(value: unknown, path: string, f: Fields, required: boolean): string[] {
  if (value === undefined && !required) return [];
  if (!Array.isArray(value) || value.length < 1 || value.length > 20) {
    f.add(path, "List between 1 and 20 sizes or options.");
    return [];
  }
  const out = value.map((v) => (typeof v === "string" ? v.trim() : ""));
  if (out.some((v) => !VARIANT.test(v))) f.add(path, "Use short size names like S, M, XL or Standard.");
  if (new Set(out.map((v) => v.toLowerCase())).size !== out.length) f.add(path, "Each size can appear only once.");
  return out;
}

/** A new individual item. Bundles and their parts are configured by reviewed migration. */
export const createProduct: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "stock");
  const f = new Fields();
  const o = object(req.body, "", ["code", "name", "category", "price", "description", "listed", "variants"], f);
  const code = text(o.code, "code", f, { required: true, max: 20, label: "a product code" })?.toUpperCase();
  const name = text(o.name, "name", f, { required: true, max: 80, label: "a name" });
  const category = text(o.category, "category", f, { required: true, max: 40, label: "a category" });
  if (category?.toLowerCase() === "bundles") f.add("category", "Bundles are set up with the committee; add an individual item here.");
  const price = integer(o.price, "price", f, { required: true, min: 100, max: 100_000_000 });
  const description = text(o.description, "description", f, { max: 300 });
  const listed = boolean(o.listed, "listed", f, false) ?? false;
  const variants = o.variants === undefined ? ["Standard"] : parseVariants(o.variants, "variants", f, true);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const id = crypto.randomUUID();
    try {
      await scope.tx.query(
        `insert into spct_private.products (event_id, id, code, name, category, price, listed, description) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [scope.eventId, id, code, name, category, price, listed, description ?? null],
      );
    } catch (e) {
      if (isUniqueViolation(e)) throw conflict("duplicate_code", "Another product already uses that code.");
      throw e;
    }
    for (const v of variants) {
      await scope.tx.query("insert into spct_private.skus (event_id, id, product_id, variant) values ($1, $2, $3, $4)", [scope.eventId, crypto.randomUUID(), id, v]);
    }
    await audit(scope, ctx, { staffId: staff.staffId, action: "product.created", targetType: "product", targetId: id, details: { code, name, category, price, listed, variants } });
    return { status: 200, body: result({ code, name }, { id, version: 1, status: listed ? "listed" : "hidden" }) };
  });
};

/** Name, price, description, listing and new sizes. Orders already placed keep their price snapshot. */
export const updateProduct: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "stock");
  if (!isUuid(req.params.id)) throw notFound();
  const f = new Fields();
  const o = object(req.body, "", ["name", "category", "price", "description", "listed", "addVariants"], f);
  const name = text(o.name, "name", f, { max: 80 });
  const category = text(o.category, "category", f, { max: 40 });
  const price = integer(o.price, "price", f, { min: 100, max: 100_000_000 });
  const description = o.description === null ? null : text(o.description, "description", f, { max: 300 });
  const listed = boolean(o.listed, "listed", f, false);
  const addVariants = parseVariants(o.addVariants, "addVariants", f, false);
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const before = await one<ProductRow>(
      scope.tx,
      "select id, code, name, category, price, listed, description, image_key, version from spct_private.products where id = $1 for update",
      [req.params.id],
    );
    if (!before) throw notFound("That product doesn’t exist.");
    checkVersion(ctx, before.version);
    const isBundle = await one<{ n: number }>(scope.tx, "select count(*)::int as n from spct_private.bundle_parts where bundle_id = $1", [before.id]);
    if (isBundle!.n && addVariants.length) throw conflict("bundle_variants", "A bundle takes its sizes from its parts.");
    const after = {
      name: name ?? before.name,
      category: category ?? before.category,
      price: price ?? centavos(before.price),
      description: description === undefined ? before.description : description,
      listed: listed ?? before.listed,
    };
    const row = await one<{ version: number }>(
      scope.tx,
      `update spct_private.products set name = $2, category = $3, price = $4, description = $5, listed = $6, version = version + 1
       where id = $1 returning version`,
      [before.id, after.name, after.category, after.price, after.description, after.listed],
    );
    for (const v of addVariants) {
      try {
        await scope.tx.query("insert into spct_private.skus (event_id, id, product_id, variant) values ($1, $2, $3, $4)", [scope.eventId, crypto.randomUUID(), before.id, v]);
      } catch (e) {
        if (isUniqueViolation(e)) throw conflict("duplicate_variant", `${v} already exists for this product.`);
        throw e;
      }
    }
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "product.updated", targetType: "product", targetId: before.id,
      details: {
        before: { name: before.name, category: before.category, price: centavos(before.price), description: before.description, listed: before.listed },
        after, addVariants,
      },
    });
    return { status: 200, body: result({ code: before.code, ...after }, { id: before.id, version: row!.version, status: after.listed ? "listed" : "hidden" }) };
  });
};

const STOCK_SORTS: Record<string, string> = {
  product: "p.code, s.id",
  available: "(s.on_hand - s.reserved)",
  onHand: "s.on_hand",
  reserved: "s.reserved",
};

/** Current balances per size, with the ledger totals beside them so any drift shows at once. */
export const listInventory: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "stock", "orders");
  const event = await loadEvent(scope);
  const low = lowStock(event);
  const q = req.query;
  const where: string[] = [];
  const params: unknown[] = [];
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    where.push(`(p.name ilike $${params.length} or p.code ilike $${params.length} or s.variant ilike $${params.length})`);
  }
  const status = q.get("status");
  if (status === "low") where.push(`(s.on_hand - s.reserved) between 1 and ${low}`);
  if (status === "out") where.push("(s.on_hand - s.reserved) <= 0");
  if (status === "available") where.push("(s.on_hand - s.reserved) > 0");
  if (status === "mismatch") where.push("(s.on_hand <> coalesce(m.hand, 0) or s.reserved <> coalesce(m.reserved, 0))");
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const from = `from spct_private.skus s join spct_private.products p on p.id = s.product_id
     left join (select sku_id, sum(delta_hand)::int as hand, sum(delta_reserved)::int as reserved from spct_private.stock_movements group by sku_id) m on m.sku_id = s.id
     left join (select a.sku_id, sum(a.released)::int as released from spct_private.allocations a group by a.sku_id) r on r.sku_id = s.id`;
  const { page, pageSize, offset } = paging(q);
  const [{ total }] = await scope.tx.query<{ total: number }>(`select count(*)::int as total ${from} ${filter}`, params);
  const rows = await scope.tx.query<{
    id: string; product_id: string; code: string; name: string; category: string; listed: boolean; variant: string;
    on_hand: number; reserved: number; released: number | null; hand: number | null; ledger_reserved: number | null; version: number;
  }>(
    `select s.id, p.id as product_id, p.code, p.name, p.category, p.listed, s.variant, s.on_hand, s.reserved, r.released,
            m.hand, m.reserved as ledger_reserved, s.version
     ${from} ${filter} order by ${sorting(q, STOCK_SORTS, "product", "s.id")} limit ${pageSize} offset ${offset}`,
    params,
  );
  const items = rows.map((r) => {
    const free = r.on_hand - r.reserved;
    return {
      id: r.id,
      productId: r.product_id,
      code: r.code,
      label: skuLabel(r.name, r.variant),
      product: r.name,
      variant: r.variant,
      category: r.category,
      listed: r.listed,
      onHand: r.on_hand,
      reserved: r.reserved,
      released: r.released ?? 0,
      available: free,
      low: free > 0 && free <= low,
      // The counters must equal the sum of their movements; anything else needs a look.
      reconciled: r.on_hand === (r.hand ?? 0) && r.reserved === (r.ledger_reserved ?? 0),
      version: r.version,
    };
  });
  return { status: 200, body: { items, total, page, pageSize } };
};

/** A counted delivery, a recount or damage: always with a reason, never below what is reserved. */
export const adjustStock: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "stock");
  if (!isUuid(req.params.id)) throw notFound();
  const f = new Fields();
  const o = object(req.body, "", ["delta", "reason"], f);
  const delta = integer(o.delta, "delta", f, { required: true, min: -100_000, max: 100_000 });
  if (delta === 0) f.add("delta", "Enter a change other than zero.");
  const why = text(o.reason, "reason", f, { required: true, max: 300, label: "a reason" });
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const sku = await one<{ id: string; on_hand: number; reserved: number; version: number; variant: string; name: string }>(
      scope.tx,
      `select s.id, s.on_hand, s.reserved, s.version, s.variant, p.name from spct_private.skus s
       join spct_private.products p on p.id = s.product_id where s.id = $1 for update of s`,
      [req.params.id],
    );
    if (!sku) throw notFound("That item doesn’t exist.");
    checkVersion(ctx, sku.version);
    if (sku.on_hand + delta! < sku.reserved) {
      throw conflict("below_reserved", `Only ${sku.on_hand - sku.reserved} unreserved; ${sku.reserved} are held for orders.`);
    }
    const row = await one<{ version: number; on_hand: number }>(
      scope.tx,
      "update spct_private.skus set on_hand = on_hand + $2, version = version + 1 where id = $1 returning version, on_hand",
      [sku.id, delta],
    );
    await movement(scope, { skuId: sku.id, hand: delta!, reserved: 0, reason: why!, staffId: staff.staffId, at: ctx.now().toISOString() });
    await audit(scope, ctx, {
      staffId: staff.staffId, action: "stock.adjusted", targetType: "sku", targetId: sku.id,
      details: { item: skuLabel(sku.name, sku.variant), before: sku.on_hand, delta, after: row!.on_hand, reason: why },
    });
    return {
      status: 200,
      body: result({ onHand: row!.on_hand, reserved: sku.reserved, available: row!.on_hand - sku.reserved }, { id: sku.id, version: row!.version }),
    };
  });
};

