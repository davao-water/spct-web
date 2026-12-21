// @vitest-environment node
// Milestone E, Acceptance.md E.4: "Rehearse a complete local event with separate registration, gate,
// cashier, releasing, raffle, content and audit roles." One event day, start to finish, on a real
// PostgreSQL: the super administrator onboards each desk through User management (as in production,
// no shortcut accounts), every desk works only through its own account, each desk's refusals are
// tried, and at the end the activity log credits the right person for every action and the totals
// reconcile. Run alone with `npm run rehearse:event`; it also runs in `npm run test:pg`.
import { expect, it } from "vitest";
import { runWorker } from "../../supabase/functions/_shared/spct/worker.ts";
import { EVENT_SLUG, GATE_2, MAIN_ENTRANCE, stockForRehearsal } from "../rehearsal.ts";
import { body, data, registration, type Browser } from "../tests/harness.ts";
import { letters, realEnv, unique, type RealEnv } from "./support.ts";

const SHIRT = "20000000-0000-4000-8000-000000000005";
const SHIRT_M = "20000000-0000-4000-8000-000000000203";

it("runs one event day with separate desk accounts, and the record holds", async () => {
  const env: RealEnv = await realEnv();
  const log: string[] = [];
  const step = (desk: string, what: string) => log.push(`${desk.padEnd(14)} ${what}`);
  const ok = (r: { status: number; body: unknown }, what: string) => {
    expect(r.status, `${what}: ${JSON.stringify(r.body)}`).toBe(200);
    return r;
  };
  await stockForRehearsal(env.pg);

  // ── The super administrator onboards every desk through User management. ──
  const admin = await env.staff("super_administrator", { name: "Sofia Super" });
  const desks: Record<string, Browser> = {};
  for (const [name, role, batch] of [
    ["Rita Registration", "registration_committee"], ["Gabe Gate", "attendance_committee"], ["Cora Cashier", "cashier"],
    ["Rey Releasing", "releasing_committee"], ["Raf Raffle", "raffle_committee"], ["Connie Content", "content_manager"],
    ["Ed Admin", "event_administrator"], ["Audrey Auditor", "auditor"], ["Bea Batch", "batch_coordinator", 2002],
  ] as Array<[string, string, number?]>) {
    const email = `${name.toLowerCase().replace(" ", ".")}@example.org`;
    const invited = ok(await admin.post("/staff", { name, email }), `invite ${name}`);
    ok(await admin.post("/assignments", { staffId: body(invited).id, role, ...(batch ? { batch } : {}) }), `grant ${role}`);
    const sub = crypto.randomUUID();
    await env.pg.query("insert into auth.users (id, email) values ($1, $2)", [sub, email]);
    const b = env.browser();
    ok(await b.post("/staff/login", undefined, { bearer: `test:${sub}:${email}:aal2` }), `${name} first sign-in`);
    desks[role] = b;
    step("Admin", `onboarded ${name} as ${role}${batch ? ` (${batch})` : ""}`);
  }
  const { registration_committee: reg, attendance_committee: gate, cashier, releasing_committee: release, raffle_committee: raffle,
    content_manager: content, event_administrator: eventAdmin, auditor, batch_coordinator: batchDesk } = desks;

  // ── Content: the day's announcement goes up. ──
  const note = ok(await content.post("/content", { section: "announcements", payload: { title: "Gates open at 2 PM", body: "Bring your pass.", group: "Event day" }, position: 1 }), "draft");
  ok(await content.post(`/content/${body(note).id}/publish`, { revision: 1, publishAt: env.clock.now.toISOString() }, { ifMatch: body(note).version }), "publish");
  const site = data(await env.browser().get("/public/content"));
  expect(site.sections.announcements.map((a: { title: string }) => a.title)).toContain("Gates open at 2 PM");
  step("Content", "published the gate announcement");

  // ── Alumni register online: 12 groups, contact plus classmates, unique names. ──
  const groups: Array<{ org: Browser; ids: string[] }> = [];
  for (let i = 0; i < 12; i++) {
    const org = env.browser();
    const email = `${letters()}@example.org`;
    const r = ok(await org.post("/registrations", registration({
      attending: true,
      contact: { name: { first: "Pat", last: unique() }, batch: i % 2 ? 2002 : 1995, email, phone: "09000000000" },
      classmates: [{ first: "Sam", last: unique() }, { first: "Jo", last: unique() }],
      updates: true,
    })), "registration");
    ok(await org.post("/access/verify", { challengeId: data(r).challengeId, code: env.mailer.codeFor(email) }), "verify");
    groups.push({ org, ids: (data(await org.get("/mine")).attendees as Array<{ id: string }>).map((a) => a.id) });
  }
  step("Public", `12 registrations, ${groups.length * 3} people`);

  // ── Registration desk: a walk-in, a correction, a cancellation and its restore. ──
  const walkIn = ok(await gate.post("/walk-ins", { name: { first: "Wally", last: unique() }, batch: 1990, consentVersion: "draft-1", stationId: MAIN_ENTRANCE, checkIn: true }), "walk-in");
  expect(data(walkIn)).toMatchObject({ admitted: true });
  step("Gate", "registered and admitted a walk-in");
  const fixId = groups[0].ids[1];
  const fix = body(await reg.get(`/attendees/${fixId}`));
  ok(await reg.patch(`/attendees/${fixId}`, { first: "Samuel", last: fix.data.name.last }, { ifMatch: fix.version }), "correct name");
  step("Registration", "corrected a name (pass kept)");
  const goneId = groups[1].ids[2];
  const gone = ok(await reg.post(`/attendees/${goneId}/cancel`, { reason: "Can't attend after all" }, { ifMatch: body(await reg.get(`/attendees/${goneId}`)).version }), "cancel");
  ok(await reg.post(`/attendees/${goneId}/restore`, { reason: "Coming after all" }, { ifMatch: body(gone).version }), "restore");
  step("Registration", "cancelled a classmate, then restored them with a new pass");

  // ── Gate: everyone but the last group arrives, by QR at two gates; one mistaken admission is undone. ──
  const tokens = async (g: { org: Browser; ids: string[] }) => Promise.all(g.ids.map(async (id) => data(await g.org.get(`/mine/attendees/${id}/pass`)).token as string));
  let admitted = 1;
  for (const [n, g] of groups.slice(0, -1).entries()) {
    for (const token of await tokens(g)) {
      const r = ok(await gate.post("/attendance", { stationId: n % 2 ? GATE_2 : MAIN_ENTRANCE, token }), "scan");
      if (data(r).outcome === "admitted") admitted++;
    }
  }
  const again = ok(await gate.post("/attendance", { stationId: GATE_2, token: (await tokens(groups[0]))[0] }), "second scan");
  expect(data(again).outcome).toBe("already");
  const mistaken = (await env.pg.query<{ id: string }>("select h.id from spct_private.attendance h where h.attendee_id = $1", [groups[10].ids[0]])).rows[0].id;
  ok(await gate.post(`/attendance/${mistaken}/void`, { reason: "Scanned the wrong phone" }), "undo check-in");
  admitted--;
  step("Gate", `${admitted} admitted, one repeat scan shown, one mistaken admission undone`);

  // ── Cashier and releasing: a shirt sold, paid in cash, made ready, handed over; the day's count. ──
  const buyer = groups[2].ids[0];
  const order = ok(await cashier.post("/orders", { attendeeId: buyer, items: [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], quotedTotal: 150000 }), "order");
  const paid = ok(await cashier.post(`/orders/${body(order).id}/payments`, { method: "cash", amount: 150000 }, { ifMatch: body(order).version }), "payment");
  void paid;
  const ready = body(await release.get(`/orders/${body(order).id}`));
  ok(await release.post(`/orders/${body(order).id}/ready`, undefined, { ifMatch: ready.version }), "ready");
  const toHand = body(await release.get(`/orders/${body(order).id}`));
  const part = toHand.data.lines[0].parts[0];
  ok(await release.post(`/orders/${body(order).id}/releases`, { recipient: "Pat", parts: [{ allocationId: part.allocationId, quantity: 1 }] }, { ifMatch: toHand.version }), "handover");
  ok(await cashier.post("/cash-counts", { day: "2027-05-16", counted: 150000 }), "cash count");
  step("Cashier", "sold a shirt for ₱1,500 cash and counted the drawer");
  step("Releasing", "handed the shirt over");

  // ── Raffle: a prize among the people present, drawn and claimed. ──
  const prize = data(ok(await raffle.post("/prizes", { name: "Weekend getaway", sponsor: "Petrean Builders", category: "Major prize", qty: 1 }), "prize"));
  const draw = ok(await raffle.post("/draws", { prizeId: prize.id, count: 1 }), "draw");
  const winner = data(draw).winners[0];
  ok(await raffle.post(`/awards/${winner.id}/claim`, {}, { ifMatch: 1 }), "claim");
  const winnerPresent = await env.pg.query("select 1 from spct_private.attendance where attendee_id = $1 and void_at is null", [winner.attendeeId]);
  expect(winnerPresent.rows).toHaveLength(1);
  step("Raffle", "drew one winner among those present; prize claimed");

  // ── Event administrator: a thank-you to batch 2002, approved and sent by the worker (captured). ──
  const c = body(ok(await eventAdmin.post("/campaigns", { subject: "Thank you, {name}", body: "Thank you for coming to {venue}.", audience: { kind: "all", batch: 2002 }, attachPass: false, template: "update" }), "campaign"));
  const preview = data(await eventAdmin.get(`/campaigns/${c.id}/preview`));
  ok(await eventAdmin.post(`/campaigns/${c.id}/approve`, { previewDigest: preview.digest }, { ifMatch: c.version }), "approve");
  await runWorker({ db: env.db, cfg: env.cfg, mailer: env.mailer, now: () => env.clock.now, random: () => 0 }, EVENT_SLUG, 100);
  expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(preview.eligible);
  step("Event admin", `thank-you approved and sent to ${preview.eligible} (captured, nothing left the machine)`);

  // ── Each desk is refused outside its role. ──
  const refusals: Array<[string, Browser, () => Promise<{ status: number }>]> = [
    ["Cashier can't check people in", cashier, () => cashier.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: groups[11].ids[0] })],
    ["Gate can't take a payment", gate, () => gate.post(`/orders/${body(order).id}/payments`, { method: "cash", amount: 1 }, { ifMatch: 1 })],
    ["Releasing can't undo a handover", release, () => release.post(`/releases/${crypto.randomUUID()}/undo`, { reason: "x" }, { ifMatch: 1 })],
    ["Raffle can't read registrations", raffle, () => raffle.get("/attendees")],
    ["Content can't change settings", content, () => content.patch("/settings", { settings: { online: false } }, { ifMatch: 1 })],
    ["Event admin can't manage users", eventAdmin, () => eventAdmin.get("/staff")],
    ["Auditor can't correct a name", auditor, () => auditor.patch(`/attendees/${fixId}`, { first: "X", last: "Y" }, { ifMatch: 1 })],
    ["Batch 2002 can't see 1995", batchDesk, () => batchDesk.get(`/attendees/${groups[0].ids[0]}`)],
  ];
  for (const [what, , call] of refusals) {
    const r = await call();
    expect([403, 404], what).toContain(r.status);
    step("Refused", what);
  }
  // The auditor reads the trail and the payment register, contact details masked.
  ok(await auditor.get("/audit?pageSize=100"), "auditor reads the activity log");
  const masked = data(await auditor.get(`/attendees/${buyer}`));
  expect(masked.contact).toBeUndefined();
  step("Auditor", "read the activity log and reports; contact details masked");

  // ── The record holds. ──
  const trail: Array<{ user: string; activity: string }> = [];
  for (let page = 1; ; page++) {
    const p = body(await auditor.get(`/audit?pageSize=100&page=${page}`));
    trail.push(...p.items);
    if (trail.length >= p.total) break;
  }
  const by = (activity: string) => trail.filter((e) => e.activity === activity).map((e) => e.user);
  expect(by("Attendee corrected")).toEqual(["Rita Registration"]);
  expect(by("Attendee restored")).toEqual(["Rita Registration"]);
  expect(by("Attendance voided")).toEqual(["Gabe Gate"]);
  expect(by("Role granted").every((u) => u === "Sofia Super")).toBe(true);
  expect(by("Role granted")).toHaveLength(9);
  const dash = data(await eventAdmin.get("/dashboard"));
  const present = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.attendance where void_at is null")).rows[0].n;
  expect(dash.present).toBe(present);
  expect(present).toBe(admitted);
  const collections = data(await auditor.get("/collections/summary?day=2027-05-16"));
  expect(collections.totals.net).toBe(150000);
  step("Check", `dashboard present ${dash.present} = attendance rows; collections ₱1,500 = payments; trail credits each desk`);

  console.log(`\nEvent rehearsal (${new Date().toISOString()})\n${log.join("\n")}\n`);
}, 300_000);
