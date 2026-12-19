// @vitest-environment node
// Milestone C acceptance (docs/Acceptance.md, "Raffle, operations and monitor") on the checked-in
// migrations, in PGlite. PGlite has one connection, so the two "simultaneous" draws run one after the
// other here; on a real Postgres the event's draw lock and the prize row lock decide them. See PROGRESS.md.
import { beforeEach, describe, expect, it } from "vitest";
import { addRehearsalStaff, EVENT_ID, MAIN_ENTRANCE } from "../rehearsal.ts";
import { body, data, makeEnv, registration, type Browser, type Env } from "./harness.ts";

let env: Env;
beforeEach(async () => {
  env = await makeEnv();
});

const letters = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghijklmnopqrstuvwxyz"[b % 26]).join("");
const unique = () => `Q${letters()}`;

/** Registers `n` classmates of one batch (the contact stays home) and returns their attendee ids. */
async function people(n: number, batch = 2002): Promise<string[]> {
  const lasts = Array.from({ length: n }, unique);
  const r = await env.browser().post(
    "/registrations",
    registration({ contact: { ...registration().contact, batch, email: `${letters()}@example.org` }, classmates: lasts.map((last) => ({ first: "Sam", last })) }),
  );
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const { rows } = await env.pg.query<{ id: string; last_name: string }>(
    "select id, last_name from spct_private.attendees where last_name in (select jsonb_array_elements_text($1::jsonb))",
    [JSON.stringify(lasts)],
  );
  return lasts.map((l) => rows.find((x) => x.last_name === l)!.id);
}

let gate: Browser | undefined;
async function checkIn(...ids: string[]) {
  gate ??= await env.staff("attendance_committee");
  for (const attendeeId of ids) {
    const r = await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
  }
}
beforeEach(() => {
  gate = undefined;
});

async function prize(by: Browser, over: Record<string, unknown> = {}) {
  const r = await by.post("/prizes", { name: "Weekend getaway", sponsor: "Petrean Builders", category: "Major prize", qty: 1, ...over });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return data(r) as { id: string; version: number };
}

const draw = (by: Browser, prizeId: string, count = 1, extra: Record<string, unknown> = {}, key?: string) =>
  by.post("/draws", { prizeId, count, ...extra }, key ? { key } : undefined);

async function settings(patch: Record<string, unknown>) {
  await env.pg.query("update spct_private.events set settings = settings || $2::jsonb, version = version + 1 where id = $1", [EVENT_ID, JSON.stringify(patch)]);
}

async function awardRows() {
  return (await env.pg.query<{ id: string; attendee_id: string; void_at: string | null; claimed_at: string | null; replaces: string | null; reason: string | null }>(
    "select id, attendee_id, void_at, claimed_at, replaces, reason from spct_private.awards",
  )).rows;
}

const winnerIds = (r: { body: unknown }) => (data(r as never).winners as Array<{ attendeeId: string }>).map((w) => w.attendeeId).sort();

describe("raffle", () => {
  it("draws only checked-in, active people outside unresolved duplicates, and stores the pool and rules first", async () => {
    const raffle = await env.staff("raffle_committee");
    const [a, b, absent] = await people(3);
    await checkIn(a, b);
    // The same name twice: the second waits for review and the first is held out of the draw until resolved.
    const twin = unique();
    const reg = (await env.browser().post("/registrations", registration({ classmates: [{ first: "Twin", last: twin }], contact: { ...registration().contact, email: "t1@example.org" } }))).status;
    expect(reg).toBe(200);
    const { rows: [first] } = await env.pg.query<{ id: string }>("select id from spct_private.attendees where last_name = $1", [twin]);
    await checkIn(first.id);
    expect((await env.browser().post("/registrations", registration({ classmates: [{ first: "Twin", last: twin }], contact: { ...registration().contact, email: "t2@example.org" } }))).status).toBe(200);
    expect((await env.pg.query("select 1 from spct_private.duplicate_reviews where decision = 'pending'")).rows).toHaveLength(1);

    expect(data(await raffle.get("/raffle/summary"))).toMatchObject({ drawOpen: true, eligible: 2, pendingDuplicates: 1 });
    const p = await prize(raffle, { qty: 5 });
    const r = await draw(raffle, p.id, 2);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(winnerIds(r)).toEqual([a, b].sort());
    expect(data(r)).toMatchObject({ code: "RF-001", eligible: 2, count: 2, rules: { requireCheckin: true, repeatWinners: false, batch: null, source: null } });
    expect(winnerIds(r)).not.toContain(absent);

    const { rows: [stored] } = await env.pg.query<{ pool: string[]; rules: Record<string, unknown>; staff_id: string }>("select pool, rules, staff_id from spct_private.draws");
    expect([...stored.pool].sort()).toEqual([a, b].sort());
    expect(stored.rules).toMatchObject({ requireCheckin: true, count: 2 });
    // Each person wins once: nobody is left.
    const again = await draw(raffle, p.id, 1);
    expect(again.status).toBe(409);
    expect(body(again).code).toBe("not_enough_eligible");
    const log = await env.pg.query<{ action: string }>("select action from spct_private.audit_log where action = 'raffle.drawn'");
    expect(log.rows).toHaveLength(1);
  });

  it("one prize left, two draws: exactly one award commits; a retried draw returns the same winners", async () => {
    const deskA = await env.staff("raffle_committee", { name: "Desk A" });
    const deskB = await env.staff("raffle_committee", { name: "Desk B" });
    await checkIn(...(await people(6)));
    const p = await prize(deskA, { qty: 1 });
    const key = "draw-key-0000000000000001";
    const first = await draw(deskA, p.id, 1, {}, key);
    const second = await draw(deskB, p.id, 1);
    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(body(second).code).toBe("prize_exhausted");
    expect((await awardRows()).filter((w) => !w.void_at)).toHaveLength(1);
    // The same request again (a lost answer) replays the stored result instead of drawing.
    const retry = await draw(deskA, p.id, 1, {}, key);
    expect(retry.status).toBe(200);
    expect(data(retry).id).toBe(data(first).id);
    expect(winnerIds(retry)).toEqual(winnerIds(first));
    expect((await awardRows())).toHaveLength(1);
    const list = body(await deskA.get("/prizes")).items;
    expect(list.find((x: { id: string }) => x.id === p.id)).toMatchObject({ awarded: 1, remaining: 0, status: "exhausted" });
  });

  it("asking for more winners than are left is refused before anything is drawn", async () => {
    const raffle = await env.staff("raffle_committee");
    await checkIn(...(await people(6)));
    const p = await prize(raffle, { qty: 2 });
    const r = await draw(raffle, p.id, 3);
    expect(r.status).toBe(409);
    expect(body(r).code).toBe("prize_exhausted");
    expect((await draw(raffle, p.id, 6)).status).toBe(422); // at most five per round
    expect(await awardRows()).toHaveLength(0);
  });

  it("replaces an absent winner with someone else, keeps both in history, and replay never draws", async () => {
    const raffle = await env.staff("raffle_committee");
    const [a, b] = await people(2);
    await checkIn(a, b);
    const p = await prize(raffle, { qty: 1 });
    const original = await draw(raffle, p.id, 1);
    const [award] = data(original).winners;

    expect((await raffle.post(`/awards/${award.id}/redraw`, { reason: "" }, { ifMatch: 1 })).status).toBe(422);
    expect((await raffle.post(`/awards/${award.id}/redraw`, { reason: "Absent after final call" })).status).toBe(428);
    expect((await raffle.post(`/awards/${award.id}/redraw`, { reason: "Absent after final call" }, { ifMatch: 2 })).status).toBe(412);
    const re = await raffle.post(`/awards/${award.id}/redraw`, { reason: "Absent after final call" }, { ifMatch: 1 });
    expect(re.status, JSON.stringify(re.body)).toBe(200);
    // Two eligible people, the absent one excluded: the replacement can only be the other.
    expect(data(re).winners[0].attendeeId).toBe(award.attendeeId === a ? b : a);
    expect(data(re)).toMatchObject({ code: "RF-002", replaces: award.id, reason: "Absent after final call", eligible: 1 });

    const rows = await awardRows();
    expect(rows).toHaveLength(2);
    const voided = rows.find((w) => w.id === award.id)!;
    expect(voided.void_at).not.toBeNull();
    expect(voided.reason).toBe("Absent after final call");
    expect(rows.find((w) => w.replaces === award.id)!.void_at).toBeNull();

    // Replay: the stored round, as it was, with its history; no new draw.
    const replay = await raffle.get(`/draws/${data(original).id}`);
    expect(data(replay).winners[0]).toMatchObject({ id: award.id, attendeeId: award.attendeeId, status: "redrawn", replacedBy: data(re).winners[0].id, redrawnBy: "raffle_committee" });
    expect((await raffle.get(`/draws/${data(original).id}`)).body).toEqual(replay.body);
    expect((await env.pg.query("select 1 from spct_private.draws")).rows).toHaveLength(2);
    expect(body(await raffle.get("/prizes")).items[0]).toMatchObject({ awarded: 1, remaining: 0 });
    const history = body(await raffle.get("/draws")).items;
    expect(history.map((d: { code: string }) => d.code)).toEqual(["RF-002", "RF-001"]);
  });

  it("with nobody left to replace them, a redraw changes nothing — even with repeat wins on", async () => {
    const raffle = await env.staff("raffle_committee");
    const [only] = await people(1);
    await checkIn(only);
    const p = await prize(raffle, { qty: 1 });
    const [award] = data(await draw(raffle, p.id, 1)).winners;
    const before = await awardRows();
    const r = await raffle.post(`/awards/${award.id}/redraw`, { reason: "Absent" }, { ifMatch: 1 });
    expect(r.status).toBe(409);
    expect(body(r).code).toBe("no_eligible");
    await settings({ repeat_winners: true });
    expect(body(await raffle.post(`/awards/${award.id}/redraw`, { reason: "Absent" }, { ifMatch: 1 })).code).toBe("no_eligible");
    expect(await awardRows()).toEqual(before);
    expect((await env.pg.query("select 1 from spct_private.draws")).rows).toHaveLength(1);
    expect(data(await raffle.get(`/draws/${award.drawId}`)).winners[0].status).toBe("unclaimed");
  });

  it("changing a rule later keeps each draw's original eligibility snapshot", async () => {
    const raffle = await env.staff("raffle_committee");
    const host = await people(2, 2002);
    const other = await people(2, 1999);
    const late = await people(1, 2002);
    await checkIn(...host, ...other);
    const p = await prize(raffle, { qty: 5 });
    const first = await draw(raffle, p.id, 1, { batch: 2002 });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(data(first).rules).toEqual({ requireCheckin: true, repeatWinners: false, batch: 2002, source: null });
    expect(data(first).eligible).toBe(2);
    const snapshot = (await env.pg.query("select rules, pool from spct_private.draws where id = $1", [data(first).id])).rows[0];

    // Later rules: everyone registered qualifies, repeat wins allowed, all batches.
    await settings({ require_checkin: false, repeat_winners: true });
    const second = await draw(raffle, p.id, 1);
    expect(data(second).rules).toEqual({ requireCheckin: false, repeatWinners: true, batch: null, source: null });
    expect(data(second).eligible).toBe(host.length + other.length + late.length);

    expect((await env.pg.query("select rules, pool from spct_private.draws where id = $1", [data(first).id])).rows[0]).toEqual(snapshot);
    expect(data(await raffle.get(`/draws/${data(first).id}`))).toMatchObject({ eligible: 2, rules: { batch: 2002, requireCheckin: true } });
  });

  it("records a claim once, by whom and when, and never on a redrawn result", async () => {
    const raffle = await env.staff("raffle_committee", { name: "Raffle Desk" });
    const [a, b, c] = await people(3);
    await checkIn(a, b, c);
    const p = await prize(raffle, { qty: 2 });
    const [w1, w2] = data(await draw(raffle, p.id, 2)).winners;
    // Within the staff idle limit, so the desk stays signed in.
    env.clock.now = new Date("2027-05-16T07:20:00Z");
    expect((await raffle.post(`/awards/${w1.id}/claim`, {})).status).toBe(428);
    const claimed = await raffle.post(`/awards/${w1.id}/claim`, {}, { ifMatch: 1 });
    expect(claimed.status).toBe(200);
    expect(data(claimed)).toMatchObject({ status: "claimed", claimedBy: "Raffle Desk", claimedAt: "2027-05-16T07:20:00.000Z", version: 2 });
    expect((await raffle.post(`/awards/${w1.id}/claim`, {}, { ifMatch: 1 })).status).toBe(412);
    expect(body(await raffle.post(`/awards/${w1.id}/claim`, {}, { ifMatch: 2 })).code).toBe("already_claimed");
    expect(body(await raffle.post(`/awards/${w1.id}/redraw`, { reason: "Changed mind" }, { ifMatch: 2 })).code).toBe("already_claimed");

    await raffle.post(`/awards/${w2.id}/redraw`, { reason: "Absent" }, { ifMatch: 1 });
    expect(body(await raffle.post(`/awards/${w2.id}/claim`, {}, { ifMatch: 2 })).code).toBe("award_redrawn");
    const unclaimed = body(await raffle.get("/awards?status=unclaimed")).items;
    expect(unclaimed).toHaveLength(1);
    expect(unclaimed[0].replaces).toBe(w2.id);
    expect(body(await raffle.get("/awards?status=redrawn")).items.map((x: { id: string }) => x.id)).toEqual([w2.id]);
  });

  it("enforces the raffle permission, the draw switch and the prize rules", async () => {
    const raffle = await env.staff("raffle_committee");
    const cashier = await env.staff("cashier");
    await checkIn(...(await people(3)));
    const p = await prize(raffle, { qty: 2 });
    expect((await cashier.get("/prizes")).status).toBe(403);
    expect((await draw(cashier, p.id)).status).toBe(403);
    expect((await cashier.post("/prizes", { name: "X", sponsor: "Y", qty: 1 })).status).toBe(403);
    expect(body(await raffle.post("/prizes", { name: "", qty: 0, category: "Huge" })).fields).toMatchObject({ name: expect.any(String), sponsor: expect.any(String), qty: expect.any(String), category: expect.any(String) });

    expect((await raffle.patch(`/prizes/${p.id}`, { hidden: true }, { ifMatch: p.version + 1 })).status).toBe(412);
    const paused = await raffle.patch(`/prizes/${p.id}`, { hidden: true }, { ifMatch: p.version });
    expect(data(paused).status).toBe("paused");
    expect(body(await draw(raffle, p.id)).code).toBe("prize_paused");
    await raffle.patch(`/prizes/${p.id}`, { hidden: false }, { ifMatch: p.version + 1 });
    expect((await draw(raffle, p.id, 2)).status).toBe(200);
    expect(body(await raffle.patch(`/prizes/${p.id}`, { qty: 1 }, { ifMatch: p.version + 2 })).code).toBe("below_awarded");

    await settings({ draw: false });
    const closed = await draw(raffle, (await prize(raffle)).id);
    expect(closed.status).toBe(409);
    expect(body(closed).code).toBe("draw_closed");
    expect(data(await raffle.get("/raffle/summary")).drawOpen).toBe(false);
  });

  it("prize and award ids of one event don't work in another", async () => {
    const raffle = await env.staff("raffle_committee");
    const [a] = await people(1);
    await checkIn(a);
    const p = await prize(raffle);
    const [award] = data(await draw(raffle, p.id, 1)).winners;

    await env.pg.query(
      `insert into spct_private.events (id, slug, title, venue, starts_at, host_batch, host_label, max_batch, state, settings)
       values ('10000000-0000-4000-8000-000000000002', 'homecoming-2028', 'Next', 'SPCT', '2028-05-21T15:00:00+08:00', 2003, 'Host', 2028, 'live', '{"draw":true,"wall":true}')`,
    );
    const email = `raffle.two.${letters()}@example.org`;
    const { staffId, authUserId } = await addRehearsalStaff(env.pg, env.cfg.lookupKey, { email, name: "Two", role: "raffle_committee" });
    await env.pg.query("insert into spct_private.assignments (event_id, id, staff_id, role_code) values ('10000000-0000-4000-8000-000000000002', $1, $2, 'raffle_committee')", [
      crypto.randomUUID(),
      staffId,
    ]);
    const elsewhere = env.browser("homecoming-2028");
    expect((await elsewhere.post("/staff/login", undefined, { bearer: `test:${authUserId}:${email}:aal2` })).status).toBe(200);
    expect((await elsewhere.patch(`/prizes/${p.id}`, { hidden: true }, { ifMatch: p.version })).status).toBe(404);
    expect((await draw(elsewhere, p.id)).status).toBe(404);
    expect((await elsewhere.post(`/awards/${award.id}/claim`, {}, { ifMatch: 1 })).status).toBe(404);
    expect((await elsewhere.get(`/draws/${award.drawId}`)).status).toBe(404);
    expect(body(await elsewhere.get("/prizes")).items).toHaveLength(0);
  });
});

describe("live monitor and venue display", () => {
  async function pairScreen(monitor: Browser, hours?: number) {
    const created = await monitor.post("/monitor/pairings", { label: "Stage LED", ...(hours ? { hours } : {}) });
    expect(created.status, JSON.stringify(created.body)).toBe(200);
    const screen = env.browser();
    const paired = await screen.post("/display/pair", { code: data(created).code });
    expect(paired.status, JSON.stringify(paired.body)).toBe(200);
    return { screen, id: data(created).id as string };
  }

  it("pairs a screen only with a fresh, unused code", async () => {
    const monitor = await env.staff("content_manager");
    const created = await monitor.post("/monitor/pairings", { label: "Stage LED" });
    expect(data(created).code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);
    expect(JSON.stringify((await env.pg.query("select * from spct_private.display_pairings")).rows)).not.toContain(data(created).code.replace("-", ""));

    env.clock.now = new Date(env.clock.now.getTime() + 11 * 60 * 1000);
    const late = await env.browser().post("/display/pair", { code: data(created).code });
    expect(late.status).toBe(409);
    expect(body(late).code).toBe("code_invalid");

    const fresh = await monitor.post("/monitor/pairings", { label: "Lobby screen" });
    const screen = env.browser();
    // Typed loosely: lower case, no hyphen.
    expect((await screen.post("/display/pair", { code: data(fresh).code.replace("-", "").toLowerCase() })).status).toBe(200);
    expect(screen.displayToken).toBeTruthy();
    expect((await env.browser().post("/display/pair", { code: data(fresh).code })).status).toBe(409);
    expect((await screen.get("/display")).status).toBe(200);

    const pairings = data(await monitor.get("/monitor")).pairings;
    expect(pairings.map((p: { label: string; status: string }) => [p.label, p.status])).toEqual([["Lobby screen", "active"], ["Stage LED", "expired"]]);
    // A staff session is not a display grant.
    expect((await monitor.get("/display")).status).toBe(401);
  });

  it("shows only approved fields; names only when the operator allows; hold hides everything; resume restores", async () => {
    const monitor = await env.staff("event_administrator");
    const raffle = await env.staff("raffle_committee");
    const [a] = await people(1);
    await checkIn(a);
    const p = await prize(raffle, { name: "Grand Cash Prize", sponsor: "DosMildos" });
    const winner = data(await draw(raffle, p.id, 1)).winners[0];
    const { screen } = await pairScreen(monitor);

    const feed = data(await screen.get("/display"));
    expect(feed).toMatchObject({ open: true, hold: false, scene: "attendance", stats: { registered: 1, present: 1, percent: 100, batchesPresent: 1 } });
    expect(feed.raffle).toEqual({ code: "RF-001", prize: "Grand Cash Prize", sponsor: "DosMildos", winners: [{ name: null, batch: 2002 }] });
    const text = JSON.stringify(feed);
    expect(text).not.toContain(winner.name.split(" ")[1]);
    expect(text).not.toMatch(/email|phone|token|order|attendeeId|example\.org/i);

    expect((await monitor.patch("/monitor", { shareNames: true })).status).toBe(428);
    const v0 = data(await monitor.get("/monitor"));
    expect(v0.state).toMatchObject({ hold: false, shareNames: false });
    const named = await monitor.patch("/monitor", { shareNames: true, notice: "Welcome home!", scene: "raffle" }, { ifMatch: 0 });
    expect(named.status, JSON.stringify(named.body)).toBe(200);
    expect(data(await screen.get("/display")).raffle.winners[0].name).toBe(winner.name);
    expect((await monitor.patch("/monitor", { hold: true }, { ifMatch: 0 })).status).toBe(412);

    expect((await monitor.patch("/monitor", { hold: true }, { ifMatch: 1 })).status).toBe(200);
    const held = data(await screen.get("/display"));
    expect(held).toMatchObject({ open: true, hold: true });
    expect(held).not.toHaveProperty("stats");
    expect(held).not.toHaveProperty("raffle");
    expect(held).not.toHaveProperty("notice");

    expect((await monitor.patch("/monitor", { hold: false }, { ifMatch: 2 })).status).toBe(200);
    const resumed = data(await screen.get("/display"));
    expect(resumed).toMatchObject({ hold: false, scene: "raffle", notice: "Welcome home!", stats: { present: 1 } });
    const audited = await env.pg.query<{ n: number }>("select count(*)::int as n from spct_private.audit_log where action = 'display.updated'");
    expect(audited.rows[0].n).toBe(3);
  });

  it("ends a screen's access when its grant expires or is revoked", async () => {
    const monitor = await env.staff("content_manager");
    const short = await pairScreen(monitor, 1);
    const other = await pairScreen(monitor);
    env.clock.now = new Date(env.clock.now.getTime() + 61 * 60 * 1000);
    const expired = await short.screen.get("/display");
    expect(expired.status).toBe(401);
    expect(body(expired).code).toBe("display_unpaired");
    expect(short.screen.displayToken).toBeUndefined(); // the cookie is cleared

    expect((await other.screen.get("/display")).status).toBe(200);
    // An hour on, the operator's own session has idled out: a colleague revokes.
    const operator = await env.staff("content_manager");
    expect((await operator.post(`/monitor/pairings/${other.id}/revoke`)).status).toBe(200);
    expect((await other.screen.get("/display")).status).toBe(401);
    expect(body(await operator.post(`/monitor/pairings/${other.id}/revoke`)).code).toBe("already_revoked");
    const statuses = data(await operator.get("/monitor")).pairings.map((p: { status: string }) => p.status).sort();
    expect(statuses).toEqual(["expired", "revoked"]);
  });

  it("warns the operator when a paired screen stops refreshing", async () => {
    const monitor = await env.staff("content_manager");
    const { screen } = await pairScreen(monitor);
    const stale = async () => data(await monitor.get("/monitor")).pairings[0].stale;
    expect(await stale()).toBe(false);
    env.clock.now = new Date(env.clock.now.getTime() + 30 * 1000);
    expect(await stale()).toBe(false);
    env.clock.now = new Date(env.clock.now.getTime() + 90 * 1000);
    expect(await stale()).toBe(true);
    const feed = data(await screen.get("/display"));
    expect(feed).toMatchObject({ refreshSeconds: 10, serverTime: env.clock.now.toISOString() });
    expect(await stale()).toBe(false);
  });

  it("with the display switched off: no new codes, and paired screens show a closed screen", async () => {
    const monitor = await env.staff("content_manager");
    const { screen } = await pairScreen(monitor);
    await settings({ wall: false });
    expect(body(await monitor.post("/monitor/pairings", { label: "Late" })).code).toBe("wall_closed");
    const closed = data(await screen.get("/display"));
    expect(closed).toMatchObject({ open: false });
    expect(closed).not.toHaveProperty("stats");
  });

  it("keeps the controls to monitor staff", async () => {
    const cashier = await env.staff("cashier");
    const raffle = await env.staff("raffle_committee");
    expect((await cashier.get("/monitor")).status).toBe(403);
    expect((await raffle.patch("/monitor", { hold: true }, { ifMatch: 0 })).status).toBe(403);
    expect((await raffle.post("/monitor/pairings", { label: "X" })).status).toBe(403);
    expect((await env.browser().get("/display")).status).toBe(401);
  });

  it("names latest arrivals only for staff who may see attendance", async () => {
    const content = await env.staff("content_manager");
    const admin = await env.staff("event_administrator");
    const [a] = await people(1);
    await checkIn(a);
    expect(data(await content.get("/monitor")).arrivals[0]).toMatchObject({ name: null, batch: 2002 });
    expect(data(await admin.get("/monitor")).arrivals[0].name).toMatch(/^Sam Q/);
  });
});

describe("event day", () => {
  it("records station status as history and refuses a stale update", async () => {
    const admin = await env.staff("event_administrator", { name: "Event Lead" });
    const stations = body(await admin.get("/stations")).items;
    expect(stations).toHaveLength(7);
    const summary = data(await admin.get("/operations/summary"));
    const gateRow = summary.stations.find((s: { id: string }) => s.id === MAIN_ENTRANCE);
    expect(gateRow).toMatchObject({ status: "Unverified", version: 1 });

    const update = { kind: "station_update", stationId: MAIN_ENTRANCE, status: "Ready", ownerLabel: "Ana", note: "Two scanners tested" };
    expect((await admin.post("/operations", update)).status).toBe(428);
    const ok = await admin.post("/operations", update, { ifMatch: 1 });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect((await admin.post("/operations", { ...update, status: "Needs support" }, { ifMatch: 1 })).status).toBe(412);
    expect(body(await admin.post("/operations", { ...update, status: "Busy" }, { ifMatch: 2 })).fields.status).toBeTruthy();

    const after = data(await admin.get("/operations/summary"));
    expect(after.ready).toBe(1);
    expect(after.stations.find((s: { id: string }) => s.id === MAIN_ENTRANCE)).toMatchObject({ status: "Ready", lead: "Ana", version: 2 });
    const log = body(await admin.get("/operations?kind=station_update")).items;
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ station: "Main entrance", status: "Ready", ownerLabel: "Ana", note: "Two scanners tested", createdBy: "Event Lead" });
    expect(body(await admin.patch(`/operations/${log[0].id}`, { note: "edit" }, { ifMatch: 1 })).code).toBe("read_only");
  });

  it("confirms and reopens the eight opening checks with who and when", async () => {
    const admin = await env.staff("super_administrator", { name: "Lead" });
    expect(data(await admin.get("/operations/summary")).checks).toHaveLength(8);
    env.clock.now = new Date("2027-05-16T05:00:00Z");
    const done = await admin.post("/operations", { kind: "check", check: "cash" });
    expect(done.status, JSON.stringify(done.body)).toBe(200);
    expect(body(await admin.post("/operations", { kind: "check", check: "cash" })).code).toBe("check_exists");
    expect((await admin.post("/operations", { kind: "check", check: "coffee" })).status).toBe(422);
    let checks = data(await admin.get("/operations/summary")).checks;
    expect(checks.find((c: { key: string }) => c.key === "cash")).toMatchObject({ team: "Treasury", done: true, by: "Lead" });
    expect(data(await admin.get("/operations/summary")).checksDone).toBe(1);

    const reopened = await admin.patch(`/operations/${data(done).id}`, { status: "Open" }, { ifMatch: 1 });
    expect(reopened.status).toBe(200);
    expect(body(await admin.patch(`/operations/${data(done).id}`, { status: "Open" }, { ifMatch: 2 })).code).toBe("unchanged");
    checks = data(await admin.get("/operations/summary")).checks;
    expect(checks.find((c: { key: string }) => c.key === "cash")).toMatchObject({ done: false, version: 2 });
    const actions = (await env.pg.query<{ action: string }>("select action from spct_private.audit_log where target_id = $1 order by created_at", [data(done).id])).rows.map((r) => r.action);
    expect(actions).toEqual(["check.confirmed", "check.reopened"]);
  });

  it("keeps every incident note and the earlier values through to resolution", async () => {
    const admin = await env.staff("event_administrator", { name: "Event Lead" });
    expect(body(await admin.post("/operations", { kind: "incident", title: "Scanner down" })).fields).toMatchObject({ ownerLabel: expect.any(String), note: expect.any(String) });
    const logged = await admin.post("/operations", { kind: "incident", title: "Scanner down", stationId: MAIN_ENTRANCE, ownerLabel: "Ben", priority: "High", note: "Switched to Gate 2" });
    expect(logged.status, JSON.stringify(logged.body)).toBe(200);
    const id = data(logged).id;
    expect(data(logged)).toMatchObject({ status: "Open", priority: "High", station: "Main entrance" });

    expect((await admin.patch(`/operations/${id}`, { status: "In progress" }, { ifMatch: 1 })).status).toBe(422); // every save says what was done
    expect((await admin.patch(`/operations/${id}`, { status: "In progress", note: "Spare scanner on the way" }, { ifMatch: 1 })).status).toBe(200);
    expect((await admin.patch(`/operations/${id}`, { status: "Resolved", note: "Replaced" }, { ifMatch: 1 })).status).toBe(412);
    expect(data(await admin.get("/operations/summary")).openIncidents).toHaveLength(1);
    expect((await admin.patch(`/operations/${id}`, { status: "Resolved", priority: "Normal", note: "Scanner replaced" }, { ifMatch: 2 })).status).toBe(200);

    const record = data(await admin.get(`/operations/${id}`));
    expect(record).toMatchObject({ status: "Resolved", priority: "Normal", note: "Scanner replaced", version: 3 });
    expect(record.history.map((h: { action: string; note: string }) => [h.action, h.note])).toEqual([
      ["incident.resolved", "Scanner replaced"],
      ["incident.updated", "Spare scanner on the way"],
      ["incident.logged", "Switched to Gate 2"],
    ]);
    expect(record.history[0].before).toMatchObject({ status: "In progress", priority: "High", note: "Spare scanner on the way" });
    expect(data(await admin.get("/operations/summary")).openIncidents).toHaveLength(0);
    expect(body(await admin.get("/operations?kind=incident&q=scanner")).total).toBe(1);
  });

  it("adds shift notes, audits the summary download and keeps event day to coordinators", async () => {
    const admin = await env.staff("event_administrator");
    const note = await admin.post("/operations", { kind: "handover", ownerLabel: "Carla", note: "Count the cashier drawer at 6 PM" });
    expect(note.status).toBe(200);
    expect(body(await admin.patch(`/operations/${data(note).id}`, { note: "x" }, { ifMatch: 1 })).code).toBe("read_only");
    const summary = data(await admin.get("/operations/summary?download=1"));
    expect(summary.handovers[0]).toMatchObject({ ownerLabel: "Carla", note: "Count the cashier drawer at 6 PM" });
    expect(summary).toMatchObject({ present: 0, awaitingPickup: 0, eligible: 0, ready: 0, checksDone: 0 });
    expect((await env.pg.query("select 1 from spct_private.audit_log where action = 'operations.summary_downloaded'")).rows).toHaveLength(1);

    const cashier = await env.staff("cashier");
    const gateStaff = await env.staff("attendance_committee");
    expect((await cashier.get("/operations/summary")).status).toBe(403);
    expect((await gateStaff.get("/operations")).status).toBe(403);
    expect((await gateStaff.post("/operations", { kind: "handover", ownerLabel: "X", note: "Y" })).status).toBe(403);
    expect((await gateStaff.get("/stations")).status).toBe(200);
  });
});
