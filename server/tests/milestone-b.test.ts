// @vitest-environment node
// Milestone B acceptance (docs/Acceptance.md, "Fundraising") on the checked-in migration, in PGlite.
// PGlite has one connection, so the "simultaneous" cases run one after the other here; the row locks
// that decide them on a real Postgres are the same statements. See PROGRESS.md.
import { beforeEach, describe, expect, it } from "vitest";
import { EVENT_ID, stockForRehearsal } from "../rehearsal.ts";
import { body, data, makeEnv, registration, type Browser, type Env } from "./harness.ts";

const P = (n: number) => `20000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const SKU = (n: number) => `20000000-0000-4000-8000-000000000${n}`;
const COMPLETE = P(1);
const SHIRT = P(5);
const CAP = SKU(200);
const SHIRT_M = SKU(203);
const SPORTS_TUMBLER = SKU(208);
const TOTE = SKU(209);
const GOLF_UMBRELLA = SKU(212);

let env: Env;
beforeEach(async () => {
  env = await makeEnv();
  await stockForRehearsal(env.pg);
});

/** Sets on-hand through the ledger, as a counted delivery would. */
async function setOnHand(skuId: string, onHand: number) {
  const { rows } = await env.pg.query<{ on_hand: number }>("select on_hand from spct_private.skus where id = $1", [skuId]);
  const delta = onHand - rows[0].on_hand;
  if (!delta) return;
  await env.pg.query("update spct_private.skus set on_hand = $2 where id = $1", [skuId, onHand]);
  await env.pg.query(
    "insert into spct_private.stock_movements (event_id, id, sku_id, delta_hand, delta_reserved, reason) values ($1, $2, $3, $4, 0, 'test count')",
    [EVENT_ID, crypto.randomUUID(), skuId, delta],
  );
}

async function sku(id: string) {
  const { rows } = await env.pg.query<{ on_hand: number; reserved: number }>("select on_hand, reserved from spct_private.skus where id = $1", [id]);
  return rows[0];
}

/**
 * After every step: counters equal the sum of their movements, reserved equals what open orders still
 * hold, and no counter went negative. This is the stock reconciliation the kit asks for.
 */
async function reconciled() {
  const { rows } = await env.pg.query<{ id: string; on_hand: number; reserved: number; hand: number; held: number; ledger_reserved: number }>(
    `select s.id, s.on_hand, s.reserved,
            coalesce((select sum(delta_hand) from spct_private.stock_movements m where m.sku_id = s.id), 0)::int as hand,
            coalesce((select sum(delta_reserved) from spct_private.stock_movements m where m.sku_id = s.id), 0)::int as ledger_reserved,
            coalesce((select sum(a.qty - a.released) from spct_private.allocations a join spct_private.orders o on o.id = a.order_id
                      where a.sku_id = s.id and o.cancelled_at is null), 0)::int as held
     from spct_private.skus s where s.event_id = $1`,
    [EVENT_ID],
  );
  for (const r of rows) {
    expect({ id: r.id, onHand: r.on_hand, reserved: r.reserved }).toEqual({ id: r.id, onHand: r.hand, reserved: r.ledger_reserved });
    expect({ id: r.id, reserved: r.reserved }).toEqual({ id: r.id, reserved: r.held });
    expect(r.on_hand).toBeGreaterThanOrEqual(r.reserved);
  }
}

/** Letters only, so every made-up person passes the name rules and never looks like a duplicate. */
const letters = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghijklmnopqrstuvwxyz"[b % 26]).join("");
const unique = () => `Q${letters()}`;

/** A registered person (a classmate with a unique name) and the organizer browser signed in to their group. */
async function attendee(over: Record<string, unknown> = {}): Promise<{ org: Browser; id: string }> {
  const org = env.browser();
  const reg = await org.post("/registrations", registration({ classmates: [{ first: "Sam", last: unique() }], ...over }));
  expect(reg.status, JSON.stringify(reg.body)).toBe(200);
  const email = (over.contact as { email?: string } | undefined)?.email ?? "alex@example.org";
  await org.post("/access/verify", { challengeId: data(reg).challengeId, code: env.mailer.codeFor(email) });
  const id = data(await org.get("/mine")).attendees[0].id;
  return { org, id };
}

const complete = (size = SHIRT_M) => ({ productId: COMPLETE, quantity: 1, skuIds: [CAP, size, SPORTS_TUMBLER, TOTE, GOLF_UMBRELLA] });

async function order(by: Browser, attendeeId: string, items: unknown[], quotedTotal: number) {
  return by.post("/orders", { attendeeId, items, quotedTotal });
}

describe("catalog and reservations", () => {
  it("lists all 12 catalog entries, resolves bundles server-side and hides stock counts from the public", async () => {
    const r = await env.browser().get("/public/products");
    expect(r.status).toBe(200);
    const { products, salesOpen } = data(r);
    expect(salesOpen).toBe(true);
    expect(products).toHaveLength(12);
    const byCode = Object.fromEntries(products.map((p: { code: string }) => [p.code, p]));
    expect(byCode["SPCT-01"]).toMatchObject({ name: "Complete bundle", price: 500000, kind: "bundle" });
    expect(byCode["SPCT-01"].options.map((o: { name: string }) => o.name)).toEqual(["Embroidered cap", "Cotton T-shirt", "Sports tumbler", "Canvas tote", "Golf umbrella"]);
    expect(byCode["SPCT-02"].options).toHaveLength(3);
    expect(byCode["SPCT-03"].options).toHaveLength(3);
    expect(byCode["SPCT-05"].options[0].variants.map((v: { label: string }) => v.label)).toEqual(["XS", "S", "M", "L", "XL", "2XL", "3XL"]);
    expect(JSON.stringify(products)).not.toMatch(/onHand|reserved|"free"/);
  });

  it("reserves each of the 12 entries at its own price, components counted once per part", async () => {
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    const { products } = data(await env.browser().get("/public/products"));
    for (const p of products as Array<{ id: string; price: number; options: Array<{ variants: Array<{ skuId: string; label: string }> }> }>) {
      const skuIds = p.options.map((o) => (o.variants.find((v) => v.label === "M") ?? o.variants[0]).skuId);
      const r = await order(cashier, id, [{ productId: p.id, quantity: 1, skuIds }], p.price);
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(data(r).total).toBe(p.price);
      await reconciled();
    }
    // The Complete, Campus and Everyday bundles and the single tee each hold one medium shirt.
    expect((await sku(SHIRT_M)).reserved).toBe(4);
    // A bundle is its own price, not the sum of its parts (₱5,000 vs ₱5,500 retail).
    expect(products.find((p: { id: string }) => p.id === COMPLETE).price).toBe(500000);
  });

  it("sells the last medium shirt once: bundle first, the single tee is refused", async () => {
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    await setOnHand(SHIRT_M, 1);
    const bundle = await order(cashier, id, [complete()], 500000);
    expect(bundle.status).toBe(200);
    const single = await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000);
    expect(single.status).toBe(409);
    expect(body(single).code).toBe("out_of_stock");
    expect((await sku(SHIRT_M)).reserved).toBe(1);
    await reconciled();
  });

  it("sells the last medium shirt once: single tee first, the bundle is refused and loses no other part", async () => {
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    await setOnHand(SHIRT_M, 1);
    const before = await Promise.all([CAP, SPORTS_TUMBLER, TOTE, GOLF_UMBRELLA].map(sku));
    expect((await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000)).status).toBe(200);
    const bundle = await order(cashier, id, [complete()], 500000);
    expect(bundle.status).toBe(409);
    expect(body(bundle).code).toBe("out_of_stock");
    expect(await Promise.all([CAP, SPORTS_TUMBLER, TOTE, GOLF_UMBRELLA].map(sku))).toEqual(before);
    await reconciled();
  });

  it("refuses zero quantity, hidden items, a size on the wrong part, duplicate lines, stale quotes and inactive owners", async () => {
    const cashier = await env.staff("cashier");
    const { org, id } = await attendee();
    const zero = await order(cashier, id, [{ ...complete(), quantity: 0 }], 500000);
    expect(zero.status).toBe(422);
    expect(body(zero).fields["items.0.quantity"]).toBeDefined();

    await env.pg.query("update spct_private.products set listed = false where id = $1", [SHIRT]);
    expect(body(await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000)).fields["items.0.productId"]).toBeDefined();
    await env.pg.query("update spct_private.products set listed = true where id = $1", [SHIRT]);

    // A shirt size given for the umbrella slot: the umbrella has no size, so the bundle is incomplete.
    const wrong = await order(cashier, id, [{ productId: COMPLETE, quantity: 1, skuIds: [CAP, SHIRT_M, SPORTS_TUMBLER, TOTE, SKU(204)] }], 500000);
    expect(wrong.status).toBe(422);
    expect(body(wrong).fields["items.0.skuIds"]).toMatch(/Golf umbrella/);

    expect((await order(cashier, id, [complete(), complete()], 1000000)).status).toBe(422);

    const stale = await order(cashier, id, [complete()], 550000);
    expect(stale.status).toBe(409);
    expect(body(stale).code).toBe("price_changed");

    await org.post(`/mine/attendees/${id}/cancel`, { reason: "Can’t make it" });
    const inactive = await order(cashier, id, [complete()], 500000);
    expect(inactive.status).toBe(409);
    expect(body(inactive).code).toBe("attendee_inactive");
    await reconciled();
    expect((await sku(CAP)).reserved).toBe(0);
  });

  it("lets an organizer order only for their own group, and shows the order in My Registration", async () => {
    const mine = await attendee();
    const theirs = await attendee({ contact: { ...registration().contact, name: { first: "Kim", last: "Other" }, email: "kim@example.org" }, classmates: [{ first: "Lou", last: "Other" }] });
    const r = await mine.org.post("/mine/orders", { attendeeId: mine.id, items: [complete()], quotedTotal: 500000 });
    expect(r.status).toBe(200);
    expect((await mine.org.post("/mine/orders", { attendeeId: theirs.id, items: [complete()], quotedTotal: 500000 })).status).toBe(404);
    const view = data(await mine.org.get("/mine"));
    expect(view.orders).toHaveLength(1);
    expect(view.orders[0]).toMatchObject({ total: 500000, payment: "unpaid", pickup: null });
    expect(view.orders[0].lines[0].parts).toHaveLength(5);
  });

  it("refuses orders while sales are closed", async () => {
    await env.pg.query(`update spct_private.events set settings = settings || '{"sales":false}'::jsonb where id = $1`, [EVENT_ID]);
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    const r = await order(cashier, id, [complete()], 500000);
    expect(r.status).toBe(409);
    expect(body(r).code).toBe("sales_closed");
  });
});

describe("collection, pickup and corrections", () => {
  async function paidComplete() {
    const cashier = await env.staff("cashier", { name: "Cashier One" });
    const releaser = await env.staff("releasing_committee", { name: "Releaser One" });
    const admin = await env.staff("event_administrator", { name: "Admin One" });
    const { id } = await attendee();
    const placed = await order(cashier, id, [complete()], 500000);
    return { cashier, releaser, admin, orderId: (placed.body as { id: string }).id };
  }

  const version = async (b: Browser, orderId: string) => (await b.get(`/orders/${orderId}`)).body as { version: number; data: Record<string, unknown> };

  it("runs the kit example: ₱5,000 Complete with a medium shirt, partial pickup, then the umbrella completes it", async () => {
    const { cashier, releaser, orderId } = await paidComplete();
    let v = (await version(cashier, orderId)).version;
    const paid = await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: 500000 }, { ifMatch: v });
    expect(paid.status, JSON.stringify(paid.body)).toBe(200);
    await reconciled();

    v = (await version(releaser, orderId)).version;
    expect((await releaser.post(`/orders/${orderId}/ready`, undefined, { ifMatch: v })).status).toBe(200);
    const detail = (await version(releaser, orderId)).data as { lines: Array<{ parts: Array<{ allocationId: string; label: string }> }> };
    const parts = detail.lines[0].parts;
    const umbrella = parts.find((p) => p.label === "Golf umbrella")!;
    v = (await version(releaser, orderId)).version;
    const first = await releaser.post(
      `/orders/${orderId}/releases`,
      { recipient: "Alex Example", parts: parts.filter((p) => p !== umbrella).map((p) => ({ allocationId: p.allocationId, quantity: 1 })) },
      { ifMatch: v },
    );
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(data(first).pickup).toBe("partial");
    await reconciled();

    v = (await version(releaser, orderId)).version;
    const second = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex Example", parts: [{ allocationId: umbrella.allocationId, quantity: 1 }] }, { ifMatch: v });
    expect(data(second).pickup).toBe("claimed");
    await reconciled();
    expect(await sku(GOLF_UMBRELLA)).toEqual({ on_hand: 29, reserved: 0 });

    // One collection, unchanged by the pickups; time and actor kept on every step.
    const admin = await env.staff("event_administrator");
    const collections = body(await admin.get("/collections"));
    expect(collections.items).toHaveLength(1);
    expect(collections.items[0]).toMatchObject({ amount: 500000, method: "cash", receivedBy: { name: "Cashier One" } });
    const full = (await version(admin, orderId)).data as { payments: Array<{ receivedBy: string; paidAt: string }>; releases: Array<{ releasedBy: string; releasedAt: string; recipient: string }> };
    expect(full.payments[0]).toMatchObject({ receivedBy: "Cashier One" });
    expect(full.releases.map((r) => r.releasedBy)).toEqual(["Releaser One", "Releaser One"]);
    expect(full.releases.every((r) => !!r.releasedAt && r.recipient === "Alex Example")).toBe(true);
    const { rows } = await env.pg.query<{ action: string }>("select action from spct_private.audit_log where target_id = $1 or details->>'order' is not null order by created_at", [orderId]);
    expect(rows.map((r) => r.action)).toEqual(expect.arrayContaining(["order.created", "payment.recorded", "order.ready", "order.released"]));
  });

  it("accepts exactly one full payment: partial, excess, second, cancelled and missing references refused", async () => {
    const { cashier, orderId } = await paidComplete();
    let v = (await version(cashier, orderId)).version;
    for (const amount of [250000, 600000]) {
      const r = await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount }, { ifMatch: v });
      expect(r.status).toBe(422);
      expect(body(r).code).toBe("amount_mismatch");
    }
    const noRef = await cashier.post(`/orders/${orderId}/payments`, { method: "gcash", amount: 500000 }, { ifMatch: v });
    expect(body(noRef).fields.reference).toBeDefined();
    expect((await cashier.post(`/orders/${orderId}/payments`, { method: "gcash", reference: "gc 1234-5678", amount: 500000 }, { ifMatch: v })).status).toBe(200);
    v = (await version(cashier, orderId)).version;
    const again = await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: 500000 }, { ifMatch: v });
    expect(body(again).code).toBe("already_paid");

    // The same transfer reference, written differently, can't pay a second order.
    const { id: other } = await attendee({ contact: { ...registration().contact, name: { first: "Bea", last: "Second" }, email: "bea@example.org" } });
    const second = (await order(cashier, other, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000)).body as { id: string; version: number };
    // The order list finds an order by buyer name and by number, and filters by status.
    const buyer = data(await cashier.get(`/orders/${second.id}`)).attendee.name as string;
    const found = body(await cashier.get(`/orders?q=${encodeURIComponent(buyer.split(" ")[1])}`));
    expect(found.items.map((o: { id: string }) => o.id)).toEqual([second.id]);
    expect(body(await cashier.get(`/orders?q=${found.items[0].number}`)).total).toBe(1);
    expect(body(await cashier.get("/orders?status=paid")).items.map((o: { id: string }) => o.id)).toEqual([orderId]);
    expect((await cashier.get("/orders?from=2027-02-30")).status).toBe(200);
    const dup = await cashier.post(`/orders/${second.id}/payments`, { method: "gcash", reference: "GC12345678", amount: 150000 }, { ifMatch: second.version });
    expect(body(dup).code).toBe("duplicate_reference");

    // A cancelled order takes no money; its reservation is released.
    const cancel = await cashier.post(`/orders/${second.id}/cancel`, { reason: "Changed mind" }, { ifMatch: second.version });
    expect(cancel.status).toBe(200);
    const closed = await cashier.post(`/orders/${second.id}/payments`, { method: "cash", amount: 150000 }, { ifMatch: (cancel.body as { version: number }).version });
    expect(body(closed).code).toBe("order_cancelled");
    await reconciled();
  });

  it("only offers enabled methods", async () => {
    await env.pg.query(`update spct_private.events set settings = settings || '{"payment_methods":["cash"]}'::jsonb where id = $1`, [EVENT_ID]);
    const { cashier, orderId } = await paidComplete();
    const v = (await version(cashier, orderId)).version;
    const r = await cashier.post(`/orders/${orderId}/payments`, { method: "bank", reference: "BDO-1", amount: 500000 }, { ifMatch: v });
    expect(body(r).fields.method).toMatch(/isn’t enabled/);
  });

  it("refuses a stale or missing version", async () => {
    const { cashier, orderId } = await paidComplete();
    expect((await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: 500000 })).status).toBe(428);
    expect((await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: 500000 }, { ifMatch: 99 })).status).toBe(412);
  });

  it("reverses only with authority, a reason and nothing handed over; the record and the reservation stay", async () => {
    const { cashier, releaser, admin, orderId } = await paidComplete();
    let v = (await version(cashier, orderId)).version;
    const paymentId = data(await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: 500000 }, { ifMatch: v })).paymentId;
    v = (await version(cashier, orderId)).version;
    expect((await cashier.post(`/payments/${paymentId}/reverse`, { reason: "Wrong order" }, { ifMatch: v })).status).toBe(403);

    // Release races reversal: whichever locks the order second sees the first's result.
    await releaser.post(`/orders/${orderId}/ready`, undefined, { ifMatch: v });
    v = (await version(releaser, orderId)).version;
    const cap = ((await version(releaser, orderId)).data as { lines: Array<{ parts: Array<{ allocationId: string; label: string }> }> }).lines[0].parts.find((p) => p.label === "Embroidered cap")!;
    const out = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex Example", parts: [{ allocationId: cap.allocationId, quantity: 1 }] }, { ifMatch: v });
    expect(out.status).toBe(200);
    v = (await version(admin, orderId)).version;
    const blocked = await admin.post(`/payments/${paymentId}/reverse`, { reason: "Wrong order" }, { ifMatch: v });
    expect(body(blocked).code).toBe("items_released");

    // Return the cap, then the reversal goes through; the goods stay reserved for the unpaid order.
    expect((await releaser.post(`/releases/${data(out).releaseId}/undo`, { reason: "Returned" }, { ifMatch: v })).status).toBe(403);
    expect((await admin.post(`/releases/${data(out).releaseId}/undo`, { reason: "Returned at the desk" }, { ifMatch: v })).status).toBe(200);
    await reconciled();
    v = (await version(admin, orderId)).version;
    expect((await admin.post(`/payments/${paymentId}/reverse`, { reason: "" }, { ifMatch: v })).status).toBe(422);
    const reversed = await admin.post(`/payments/${paymentId}/reverse`, { reason: "Recorded on the wrong order" }, { ifMatch: v });
    expect(reversed.status).toBe(200);
    expect((await sku(CAP)).reserved).toBe(1);
    const detail = (await version(admin, orderId)).data as { payment: string; ready: boolean; payments: Array<{ reversedAt?: string; reason?: string }>; releases: Array<{ undoAt?: string }> };
    expect(detail).toMatchObject({ payment: "unpaid", ready: false });
    expect(detail.payments[0]).toMatchObject({ reason: "Recorded on the wrong order" });
    expect(detail.payments[0].reversedAt).toBeDefined();
    expect(detail.releases[0].undoAt).toBeDefined();

    // After the reversal a handover is refused: it needs a paid, ready order.
    v = (await version(releaser, orderId)).version;
    const late = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex Example", parts: [{ allocationId: cap.allocationId, quantity: 1 }] }, { ifMatch: v });
    expect(body(late).code).toBe("not_paid");
    await reconciled();
  });

  it("handles partial pickup, full claim, return and re-release with stock moving each time", async () => {
    const { cashier, releaser, admin, orderId } = await paidComplete();
    let v = (await version(cashier, orderId)).version;
    await cashier.post(`/orders/${orderId}/payments`, { method: "bank", reference: "BDO-778", amount: 500000 }, { ifMatch: v });
    v = (await version(releaser, orderId)).version;
    const early = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex", parts: [] }, { ifMatch: v });
    expect(early.status).toBe(422);
    const notReady = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex", parts: [{ allocationId: crypto.randomUUID(), quantity: 1 }] }, { ifMatch: v });
    expect(body(notReady).code).toBe("not_ready");
    await releaser.post(`/orders/${orderId}/ready`, undefined, { ifMatch: v });
    const parts = ((await version(releaser, orderId)).data as { lines: Array<{ parts: Array<{ allocationId: string }> }> }).lines[0].parts;

    v = (await version(releaser, orderId)).version;
    const tooMany = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex", parts: [{ allocationId: parts[0].allocationId, quantity: 2 }] }, { ifMatch: v });
    expect(tooMany.status).toBe(422);
    // Repeated components are consolidated: two lines of one unit each is two units, more than the one ordered.
    const repeated = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex", parts: [parts[0], parts[0]].map((p) => ({ allocationId: p.allocationId, quantity: 1 })) }, { ifMatch: v });
    expect(repeated.status).toBe(422);

    const all = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Jo Example (for Alex)", parts: parts.map((p) => ({ allocationId: p.allocationId, quantity: 1 })) }, { ifMatch: v });
    expect(data(all).pickup).toBe("claimed");
    expect(await sku(CAP)).toEqual({ on_hand: 29, reserved: 0 });
    await reconciled();

    v = (await version(admin, orderId)).version;
    const back = await admin.post(`/releases/${data(all).releaseId}/undo`, { reason: "Wrong size given" }, { ifMatch: v });
    expect(data(back).pickup).toBe("ready");
    expect(await sku(CAP)).toEqual({ on_hand: 30, reserved: 1 });
    await reconciled();
    expect(body(await admin.post(`/releases/${data(all).releaseId}/undo`, { reason: "Again" }, { ifMatch: (back.body as { version: number }).version })).code).toBe("already_undone");

    v = (await version(releaser, orderId)).version;
    const again = await releaser.post(`/orders/${orderId}/releases`, { recipient: "Alex Example", parts: parts.map((p) => ({ allocationId: p.allocationId, quantity: 1 })) }, { ifMatch: v });
    expect(data(again).pickup).toBe("claimed");
    await reconciled();
    const history = ((await version(admin, orderId)).data as { releases: Array<{ undoAt?: string; recipient: string }> }).releases;
    expect(history.map((h) => [h.recipient, !!h.undoAt])).toEqual([["Jo Example (for Alex)", true], ["Alex Example", false]]);
  });
});

describe("cash worksheet and stock control", () => {
  it("computes expected cash per cashier and day, keeps every count and limits cashiers to their own", async () => {
    const one = await env.staff("cashier", { name: "Cashier One" });
    const two = await env.staff("cashier", { name: "Cashier Two" });
    const auditor = await env.staff("auditor", { name: "Auditor" });
    const pay = async (cashier: Browser, method: string, reference?: string) => {
      const { id } = await attendee({ contact: { ...registration().contact, name: { first: unique(), last: "Buyer" }, email: `${letters()}@example.org` } });
      const placed = await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000);
      const o = placed.body as { id: string; version: number };
      return cashier.post(`/orders/${o.id}/payments`, { method, amount: 150000, ...(reference ? { reference } : {}) }, { ifMatch: o.version });
    };
    await pay(one, "cash");
    await pay(one, "cash");
    await pay(one, "gcash", "GC-1");
    await pay(two, "cash");

    const day = "2027-05-16";
    const mine = data(await one.get(`/collections/summary?day=${day}`));
    expect(mine.cashiers).toHaveLength(1);
    expect(mine.cashiers[0].cash.net).toBe(300000);
    expect(mine.methods.gcash.net).toBe(150000);
    expect((await one.get("/collections")).body).toMatchObject({ total: 3 });
    const peek = await one.get(`/collections/summary?day=${day}&cashierId=${mine.cashiers[0].id}`);
    expect(peek.status).toBe(200);

    const everyone = data(await auditor.get(`/collections/summary?day=${day}`));
    expect(everyone.cashiers.map((c: { name: string }) => c.name)).toEqual(["Cashier One", "Cashier Two"]);
    expect(everyone.totals.net).toBe(600000);
    const twoId = everyone.cashiers[1].id;
    expect((await one.get(`/collections/summary?day=${day}&cashierId=${twoId}`)).status).toBe(403);

    const short = await one.post("/cash-counts", { day, counted: 290000 });
    expect(body(short).fields.note).toMatch(/₱3,000/);
    expect((await one.post("/cash-counts", { day, counted: 290000, note: "₱100 change given twice" })).status).toBe(200);
    env.clock.now = new Date(env.clock.now.getTime() + 5 * 60_000);
    const fixed = await one.post("/cash-counts", { day, counted: 300000, note: "Recount" });
    expect(data(fixed)).toMatchObject({ expected: 300000, variance: 0 });
    expect((await one.post("/cash-counts", { day, counted: 150000, cashierId: twoId })).status).toBe(403);
    expect((await one.post("/cash-counts", { day: "2027-05-17", counted: 0 })).status).toBe(422);
    const counts = data(await one.get(`/collections/summary?day=${day}`)).cashiers[0].counts;
    expect(counts.map((c: { variance: number }) => c.variance)).toEqual([0, -10000]);
  });

  it("adjusts stock only with a reason and never below what is reserved", async () => {
    const stock = await env.staff("event_administrator");
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    await setOnHand(SHIRT_M, 2);
    await order(cashier, id, [{ productId: SHIRT, quantity: 2, skuIds: [SHIRT_M] }], 300000);
    const row = (body(await stock.get("/stock?q=T-shirt")).items as Array<{ id: string; variant: string; version: number; reconciled: boolean }>).find((r) => r.variant === "M")!;
    expect(row.reconciled).toBe(true);
    expect((await stock.post(`/stock/${SHIRT_M}/adjust`, { delta: 5 }, { ifMatch: row.version })).status).toBe(422);
    const below = await stock.post(`/stock/${SHIRT_M}/adjust`, { delta: -1, reason: "Damaged" }, { ifMatch: row.version });
    expect(body(below).code).toBe("below_reserved");
    const added = await stock.post(`/stock/${SHIRT_M}/adjust`, { delta: 10, reason: "Second delivery" }, { ifMatch: row.version });
    expect(data(added)).toMatchObject({ onHand: 12, reserved: 2, available: 10 });
    await reconciled();
    expect((await cashier.post(`/stock/${SHIRT_M}/adjust`, { delta: 1, reason: "x" }, { ifMatch: 1 })).status).toBe(403);
  });

  it("lets only stock managers change prices; existing orders keep their price", async () => {
    const gate = await env.staff("attendance_committee");
    const admin = await env.staff("event_administrator");
    const cashier = await env.staff("cashier");
    const { id } = await attendee();
    const placed = await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000);
    expect((await gate.patch(`/products/${SHIRT}`, { price: 1 }, { ifMatch: 1 })).status).toBe(403);
    expect((await cashier.patch(`/products/${SHIRT}`, { price: 175000 }, { ifMatch: 1 })).status).toBe(403);
    const changed = await admin.patch(`/products/${SHIRT}`, { price: 175000 }, { ifMatch: 1 });
    expect(changed.status).toBe(200);
    expect((await admin.patch(`/products/${SHIRT}`, { price: 180000 }, { ifMatch: 1 })).status).toBe(412);
    const kept = data(await admin.get(`/orders/${(placed.body as { id: string }).id}`));
    expect(kept.total).toBe(150000);
    const stale = await order(cashier, id, [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], 150000);
    expect(body(stale).code).toBe("price_changed");
  });

  it("adds a product with sizes, hidden until listed", async () => {
    const admin = await env.staff("event_administrator");
    const r = await admin.post("/products", { code: "spct-13", name: "Lanyard", category: "Accessories", price: 30000, variants: ["Standard"] });
    expect(r.status).toBe(200);
    expect((await admin.post("/products", { code: "SPCT-13", name: "Again", category: "Accessories", price: 30000 })).status).toBe(409);
    expect(data(await env.browser().get("/public/products")).products).toHaveLength(12);
    const id = (r.body as { id: string }).id;
    await admin.patch(`/products/${id}`, { listed: true }, { ifMatch: 1 });
    expect(data(await env.browser().get("/public/products")).products).toHaveLength(13);
  });

  it("keeps orders inside their event", async () => {
    const cashier = await env.staff("event_administrator", { name: "Both Events" });
    const { id } = await attendee();
    const orderId = (await order(cashier, id, [complete()], 500000)).body as { id: string };
    await env.pg.query(
      `insert into spct_private.events (id, slug, title, venue, starts_at, host_batch, host_label, max_batch, state, settings)
       values ('10000000-0000-4000-8000-000000000002', 'homecoming-2028', 'Next', 'SPCT', '2028-05-21T15:00:00+08:00', 2003, 'Host', 2028, 'live', '{"sales":true}')`,
    );
    const { rows } = await env.pg.query<{ id: string }>("select id from spct_private.staff where display_name = 'Both Events'");
    await env.pg.query("insert into spct_private.assignments (event_id, id, staff_id, role_code) values ('10000000-0000-4000-8000-000000000002', $1, $2, 'event_administrator')", [crypto.randomUUID(), rows[0].id]);
    const { rows: auth } = await env.pg.query<{ auth_user_id: string }>("select auth_user_id from spct_private.staff where id = $1", [rows[0].id]);
    const elsewhere = env.browser("homecoming-2028");
    expect((await elsewhere.post("/staff/login", undefined, { bearer: `test:${auth[0].auth_user_id}:x@example.org:aal2` })).status).toBe(200);
    expect((await elsewhere.get(`/orders/${orderId.id}`)).status).toBe(404);
    expect((await elsewhere.post(`/orders/${orderId.id}/payments`, { method: "cash", amount: 500000 }, { ifMatch: 1 })).status).toBe(404);
    expect((await elsewhere.post(`/stock/${CAP}/adjust`, { delta: 1, reason: "x" }, { ifMatch: 1 })).status).toBe(404);
    expect(body(await elsewhere.get("/orders")).total).toBe(0);
  });
});
