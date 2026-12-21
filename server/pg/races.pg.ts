// @vitest-environment node
// Milestone E, Acceptance.md E.2: the simultaneous cases on a real PostgreSQL, each request in its own
// transaction on its own connection, held at a barrier until all are open (support.ts). PGlite has one
// connection, so the milestone A–D suites could only run these one after the other.
import { beforeEach, describe, expect, it } from "vitest";
import { cipherContext } from "../../supabase/functions/_shared/spct/people.ts";
import { claimJobs, runWorker } from "../../supabase/functions/_shared/spct/worker.ts";
import { EVENT_ID, EVENT_SLUG, GATE_2, MAIN_ENTRANCE, stockForRehearsal } from "../rehearsal.ts";
import { body, data, registration, type Browser } from "../tests/harness.ts";
import { letters, realEnv, unique, type RealEnv } from "./support.ts";

let env: RealEnv;
beforeEach(async () => {
  env = await realEnv();
});

const count = async (sql: string, params: unknown[] = []) => (await env.pg.query<{ n: number }>(sql, params)).rows[0].n;

/** One group of classmates who all get passes (unique names); returns the organizer browser and the ids. */
async function group(n: number, batch = 2002, slug?: string, updates = false) {
  const org = env.browser(slug);
  const lasts = Array.from({ length: n }, unique);
  const email = `${letters()}@example.org`;
  const r = await org.post("/registrations", registration({
    contact: { ...registration().contact, batch, email },
    classmates: lasts.map((last) => ({ first: "Sam", last })),
    updates,
  }));
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const v = await org.post("/access/verify", { challengeId: data(r).challengeId, code: env.mailer.codeFor(email) });
  expect(v.status, JSON.stringify(v.body)).toBe(200);
  const ids = (data(await org.get("/mine")).attendees as Array<{ id: string }>).map((a) => a.id);
  return { org, ids };
}

async function passToken(attendeeId: string) {
  const { rows } = await env.pg.query<{ id: string; token_cipher: string; event_id: string }>(
    "select id, token_cipher, event_id from spct_private.passes where attendee_id = $1 and revoked_at is null",
    [attendeeId],
  );
  return env.cfg.cipher.decrypt(rows[0].token_cipher, cipherContext(rows[0].event_id, "passes", rows[0].id, "token"));
}

describe("races at the desks", () => {
  it("two gates scan one pass: one admits, the other shows that first arrival", async () => {
    const { ids } = await group(1);
    const token = await passToken(ids[0]);
    const a = await env.staff("attendance_committee", { name: "Gate A" });
    const b = await env.staff("attendance_committee", { name: "Gate B" });
    const [x, y] = await env.race(
      () => a.post("/attendance", { stationId: MAIN_ENTRANCE, token }),
      () => b.post("/attendance", { stationId: GATE_2, token }),
    );
    expect([x.status, y.status]).toEqual([200, 200]);
    expect([data(x).outcome, data(y).outcome].sort()).toEqual(["admitted", "already"]);
    expect(data(x).arrivedAt).toBe(data(y).arrivedAt);
    expect(await count("select count(*)::int n from spct_private.attendance where void_at is null")).toBe(1);
  });

  it("two browsers of one organizer add the tenth and eleventh classmate at once: the limit holds", async () => {
    const { org } = await group(9);
    const twin = env.browser();
    twin.organizer = org.organizer;
    const [x, y] = await env.race(
      () => org.post("/mine/classmates", { first: "Tenth", last: unique() }),
      () => twin.post("/mine/classmates", { first: "Other", last: unique() }),
    );
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect([body(x).code, body(y).code]).toContain("classmate_limit");
    expect(await count("select count(*)::int n from spct_private.attendees where not is_organizer and status in ('active','review')")).toBe(10);
  });

  it("two cashiers sell the last medium shirt at once: one order, the other is told it's gone", async () => {
    await stockForRehearsal(env.pg);
    const SHIRT = "20000000-0000-4000-8000-000000000005";
    const SHIRT_M = "20000000-0000-4000-8000-000000000203";
    const { rows } = await env.pg.query<{ on_hand: number }>("select on_hand from spct_private.skus where id = $1", [SHIRT_M]);
    await env.pg.query("update spct_private.skus set on_hand = 1 where id = $1", [SHIRT_M]);
    await env.pg.query(
      "insert into spct_private.stock_movements (event_id, id, sku_id, delta_hand, delta_reserved, reason) values ($1, $2, $3, $4, 0, 'test count')",
      [EVENT_ID, crypto.randomUUID(), SHIRT_M, 1 - rows[0].on_hand],
    );
    const p1 = (await group(1)).ids[0];
    const p2 = (await group(1)).ids[0];
    const c1 = await env.staff("cashier");
    const c2 = await env.staff("cashier");
    const tee = (attendeeId: string) => ({ attendeeId, items: [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], quotedTotal: 150000 });
    const [x, y] = await env.race(() => c1.post("/orders", tee(p1)), () => c2.post("/orders", tee(p2)));
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect([body(x).code, body(y).code]).toContain("out_of_stock");
    const sku = (await env.pg.query<{ on_hand: number; reserved: number }>("select on_hand, reserved from spct_private.skus where id = $1", [SHIRT_M])).rows[0];
    expect(sku).toEqual({ on_hand: 1, reserved: 1 });
  });

  it("a handover and a payment reversal on one order at once: exactly one happens", async () => {
    await stockForRehearsal(env.pg);
    const UMBRELLA = "20000000-0000-4000-8000-000000000008";
    const UMBRELLA_SKU = "20000000-0000-4000-8000-000000000210";
    const cashier = await env.staff("cashier");
    const releaser = await env.staff("releasing_committee");
    const admin = await env.staff("event_administrator");
    const { ids } = await group(1);
    const placed = await cashier.post("/orders", { attendeeId: ids[0], items: [{ productId: UMBRELLA, quantity: 1, skuIds: [UMBRELLA_SKU] }], quotedTotal: 100000 });
    expect(placed.status, JSON.stringify(placed.body)).toBe(200);
    const orderId = body(placed).id;
    const version = async () => body(await admin.get(`/orders/${orderId}`)).version as number;
    const paid = await cashier.post(`/orders/${orderId}/payments`, { method: "cash", amount: data(placed).total }, { ifMatch: await version() });
    expect(paid.status, JSON.stringify(paid.body)).toBe(200);
    expect((await releaser.post(`/orders/${orderId}/ready`, undefined, { ifMatch: await version() })).status).toBe(200);
    const detail = body(await admin.get(`/orders/${orderId}`));
    const part = detail.data.lines[0].parts[0];
    const [rel, rev] = await env.race(
      () => releaser.post(`/orders/${orderId}/releases`, { recipient: "Sam", parts: [{ allocationId: part.allocationId, quantity: 1 }] }, { ifMatch: detail.version }),
      () => admin.post(`/payments/${data(paid).paymentId}/reverse`, { reason: "Wrong order" }, { ifMatch: detail.version }),
    );
    expect([rel.status, rev.status].filter((s) => s === 200)).toHaveLength(1);
    const released = await count("select count(*)::int n from spct_private.releases where undo_at is null");
    const reversed = await count("select count(*)::int n from spct_private.payments where reversed_at is not null");
    expect(released + reversed).toBe(1);
  });

  it("two raffle desks draw the last prize at once: one award", async () => {
    const people = (await group(6)).ids;
    const gate = await env.staff("attendance_committee");
    for (const attendeeId of people) expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId })).status).toBe(200);
    const a = await env.staff("raffle_committee");
    const b = await env.staff("raffle_committee");
    const p = data(await a.post("/prizes", { name: "Weekend getaway", sponsor: "Petrean Builders", category: "Major prize", qty: 1 }));
    const [x, y] = await env.race(() => a.post("/draws", { prizeId: p.id, count: 1 }), () => b.post("/draws", { prizeId: p.id, count: 1 }));
    expect([x.status, y.status].sort()).toEqual([200, 409]);
    expect(await count("select count(*)::int n from spct_private.awards where void_at is null")).toBe(1);
    expect(await count("select count(*)::int n from spct_private.draws")).toBe(1);
  });

  it("the same submission three times at once (a nervous double tap): one group, one answer", async () => {
    const org = env.browser();
    const reg = registration({ contact: { ...registration().contact, email: `${letters()}@example.org` } });
    const key = `tap-${letters()}-${letters()}`;
    const replies = await env.race(...[1, 2, 3].map(() => () => org.post("/registrations", reg, { key })));
    expect(replies.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(new Set(replies.map((r) => data(r).reference)).size).toBe(1);
    expect(await count("select count(*)::int n from spct_private.registration_groups")).toBe(1);
  });
});

describe("races in administration", () => {
  it("two administrators remove each other at the same moment: one of them stays", async () => {
    const a = await env.staff("super_administrator", { name: "Admin A" });
    const b = await env.staff("super_administrator", { name: "Admin B" });
    const team = body(await a.get("/staff")).items as Array<{ name: string; roles: Array<{ assignmentId: string }> }>;
    const of = (name: string) => team.find((s) => s.name === name)!.roles[0].assignmentId;
    const [x, y] = await env.race(
      () => a.delete(`/assignments/${of("Admin B")}`, { ifMatch: 1 }),
      () => b.delete(`/assignments/${of("Admin A")}`, { ifMatch: 1 }),
    );
    expect([x.status, y.status].filter((s) => s === 200)).toHaveLength(1);
    expect(await count(
      `select count(*)::int n from spct_private.assignments a join spct_private.staff s on s.id = a.staff_id
       where a.role_code = 'super_administrator' and s.status = 'active'`,
    )).toBe(1);
  });

  it("two editors save the settings from one version: one saves, the other is told to reload", async () => {
    const a = await env.staff("super_administrator");
    const b = await env.staff("super_administrator");
    const v = body(await a.get("/settings")).version;
    const [x, y] = await env.race(
      () => a.patch("/settings", { settings: { classmate_limit: 4 } }, { ifMatch: v }),
      () => b.patch("/settings", { settings: { low_stock: 2 } }, { ifMatch: v }),
    );
    expect([x.status, y.status].sort()).toEqual([200, 412]);
    expect(await count("select version as n from spct_private.events where id = $1", [EVENT_ID])).toBe(v + 1);
  });

  it("one campaign approved from two screens at once: queued once, one copy per person", async () => {
    const admin = await env.staff("event_administrator");
    const other = await env.staff("event_administrator");
    for (let i = 0; i < 3; i++) await group(1, 1999, undefined, true);
    const c = body(await admin.post("/campaigns", {
      subject: "Hello {name}", body: "See you at {venue}.", audience: { kind: "all", batch: 1999 }, attachPass: false, template: "update",
    }));
    const preview = data(await admin.get(`/campaigns/${c.id}/preview`));
    const [x, y] = await env.race(
      () => admin.post(`/campaigns/${c.id}/approve`, { previewDigest: preview.digest }, { ifMatch: c.version }),
      () => other.post(`/campaigns/${c.id}/approve`, { previewDigest: preview.digest }, { ifMatch: c.version }),
    );
    expect([x.status, y.status].filter((s) => s === 200)).toHaveLength(1);
    expect(await count("select count(*)::int n from spct_private.deliveries where campaign_id = $1", [c.id])).toBe(preview.eligible);
  });
});

describe("the worker", () => {
  it("three workers claim at once: no job twice; running them together sends each copy once", async () => {
    const admin = await env.staff("event_administrator");
    for (let i = 0; i < 4; i++) await group(2, 1998, undefined, true);
    const c = body(await admin.post("/campaigns", {
      subject: "Hello {name}", body: "See you at {venue}.", audience: { kind: "all", batch: 1998 }, attachPass: false, template: "update",
    }));
    const preview = data(await admin.get(`/campaigns/${c.id}/preview`));
    expect((await admin.post(`/campaigns/${c.id}/approve`, { previewDigest: preview.digest }, { ifMatch: c.version })).status).toBe(200);
    const deps = { db: env.db, cfg: env.cfg, mailer: env.mailer, now: () => env.clock.now, random: () => 0 };
    const queued = await count("select count(*)::int n from spct_private.outbox where completed_at is null");
    expect(queued).toBeGreaterThan(3);

    // Claims only, at the barrier: SKIP LOCKED gives each job to one worker.
    const claims = await env.race(() => claimJobs(deps, EVENT_SLUG, 3), () => claimJobs(deps, EVENT_SLUG, 3), () => claimJobs(deps, EVENT_SLUG, 3));
    const claimed = claims.flat().map((j) => j.id);
    expect(new Set(claimed).size).toBe(claimed.length);
    expect(claimed.length).toBe(Math.min(9, queued));

    // Those leases lapse; then three whole worker runs at once finish the queue, each copy sent once.
    env.clock.now = new Date(env.clock.now.getTime() + 3 * 60_000);
    await Promise.all([1, 2, 3].map(() => runWorker(deps, EVENT_SLUG, 50)));
    await runWorker(deps, EVENT_SLUG, 50);
    const copies = env.mailer.sent.filter((m) => m.kind === "campaign").map((m) => m.customId);
    expect(copies).toHaveLength(preview.eligible);
    expect(new Set(copies).size).toBe(copies.length);
    expect(await count("select count(*)::int n from spct_private.deliveries where campaign_id = $1 and state = 'sent'", [c.id])).toBe(preview.eligible);
  });

  it("leaves a campaign that waits for approval alone", async () => {
    const admin = await env.staff("event_administrator");
    await group(2, 1997, undefined, true);
    await admin.post("/campaigns", { subject: "Draft", body: "Not yet.", audience: { kind: "all", batch: 1997 }, attachPass: false, template: "update" });
    const before = env.mailer.sent.length;
    await runWorker({ db: env.db, cfg: env.cfg, mailer: env.mailer, now: () => env.clock.now, random: () => 0 }, EVENT_SLUG, 50);
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(0);
    expect(env.mailer.sent.length).toBe(before);
  });
});

describe("rollback", () => {
  it("a request that fails before COMMIT leaves nothing: no group, no audit, no mail job, and the same key works again", async () => {
    const org = env.browser();
    const reg = registration({ contact: { ...registration().contact, email: `${letters()}@example.org` } });
    const before = {
      audit: await count("select count(*)::int n from spct_private.audit_log"),
      outbox: await count("select count(*)::int n from spct_private.outbox"),
      requests: await count("select count(*)::int n from spct_private.requests"),
    };
    env.failing.failNext = true;
    const failed = await org.post("/registrations", reg, { key: "rollback-key-000000001" });
    expect(failed.status).toBe(500);
    expect(await count("select count(*)::int n from spct_private.registration_groups")).toBe(0);
    expect(await count("select count(*)::int n from spct_private.attendees")).toBe(0);
    expect(await count("select count(*)::int n from spct_private.passes")).toBe(0);
    expect(await count("select count(*)::int n from spct_private.audit_log")).toBe(before.audit);
    expect(await count("select count(*)::int n from spct_private.outbox")).toBe(before.outbox);
    expect(await count("select count(*)::int n from spct_private.requests")).toBe(before.requests);
    // Nothing was sent for the failed attempt.
    expect(env.mailer.sent).toHaveLength(0);
    const retry = await org.post("/registrations", reg, { key: "rollback-key-000000001" });
    expect(retry.status).toBe(200);
    expect(await count("select count(*)::int n from spct_private.registration_groups")).toBe(1);
  });
});

describe("pagination", () => {
  it("pages hold every person exactly once under each sort, ties included", async () => {
    // 120 people with the same batch and many shared names: ties in every sort column.
    for (let i = 0; i < 12; i++) await group(9, 2001);
    const admin = await env.staff("event_administrator");
    const total = await count("select count(*)::int n from spct_private.attendees where status <> 'merged'");
    for (const sort of ["name", "batch", "registered", "status"]) {
      for (const direction of ["asc", "desc"]) {
        const seen: string[] = [];
        for (let page = 1; ; page++) {
          const r = body(await admin.get(`/attendees?sort=${sort}&direction=${direction}&page=${page}&pageSize=20`));
          expect(r.total).toBe(total);
          seen.push(...r.items.map((x: { id: string }) => x.id));
          if (r.items.length < 20) break;
        }
        expect(seen.length, `${sort} ${direction}`).toBe(total);
        expect(new Set(seen).size, `${sort} ${direction}`).toBe(total);
      }
    }
  });
});

describe("event scoping under load", () => {
  it("two events taking registrations and scans at once never see each other's rows", async () => {
    await env.pg.query(
      `insert into spct_private.events (id, slug, title, venue, starts_at, host_batch, host_label, max_batch, state, settings)
       values ('10000000-0000-4000-8000-000000000002', 'homecoming-2028', 'Next', 'SPCT', '2028-05-21T15:00:00+08:00', 2003, 'Host', 2028, 'live',
               '{"online":true,"gate":true,"walk":true}')`,
    );
    const work = async (slug: string, n: number) => {
      const made: Browser[] = [];
      await Promise.all(Array.from({ length: n }, async () => {
        const b = env.browser(slug);
        const r = await b.post("/registrations", registration({
          contact: { ...registration().contact, batch: 2003, email: `${letters()}@example.org` },
          classmates: [{ first: "Sam", last: unique() }],
        }));
        expect(r.status, JSON.stringify(r.body)).toBe(200);
        made.push(b);
      }));
      return made;
    };
    await Promise.all([work(EVENT_SLUG, 30), work("homecoming-2028", 20)]);
    const per = (await env.pg.query<{ event_id: string; n: number }>(
      "select event_id, count(*)::int n from spct_private.attendees group by event_id order by event_id",
    )).rows;
    expect(per).toEqual([{ event_id: EVENT_ID, n: 30 }, { event_id: "10000000-0000-4000-8000-000000000002", n: 20 }]);
    // Every row's group, pass and audit entry belong to the row's own event.
    expect(await count(
      `select count(*)::int n from spct_private.attendees a join spct_private.registration_groups g on g.id = a.group_id where g.event_id <> a.event_id`,
    )).toBe(0);
    expect(await count(
      `select count(*)::int n from spct_private.passes p join spct_private.attendees a on a.id = p.attendee_id where p.event_id <> a.event_id`,
    )).toBe(0);
    // The API of each event counts only its own.
    const admin = await env.staff("event_administrator");
    expect(body(await admin.get("/attendees?pageSize=5")).total).toBe(30);
  });
});

it("stores JSON as objects on the production driver (postgres.js), never as quoted strings", async () => {
  const admin = await env.staff("super_administrator");
  await group(1);
  const v = body(await admin.get("/settings")).version;
  expect((await admin.patch("/settings", { settings: { low_stock: 3 } }, { ifMatch: v })).status).toBe(200);
  const kinds = (await env.pg.query<{ k: string; t: string }>(
    `select 'audit' k, jsonb_typeof(details) t from spct_private.audit_log
     union all select 'requests', jsonb_typeof(result) from spct_private.requests where result is not null
     union all select 'settings', jsonb_typeof(settings) from spct_private.events`,
  )).rows;
  expect(kinds.length).toBeGreaterThan(3);
  for (const r of kinds) expect(r, r.k).toMatchObject({ t: "object" });
  expect(data(await admin.get("/settings")).settings.low_stock).toBe(3);
});
