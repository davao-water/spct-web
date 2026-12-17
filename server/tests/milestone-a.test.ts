// @vitest-environment node
// Milestone A acceptance (docs/Acceptance.md) on the checked-in migration, in PGlite.
// The two-connection race at the gates needs a real Postgres; see PROGRESS.md.
import { beforeEach, describe, expect, it } from "vitest";
import { GATE_2, MAIN_ENTRANCE } from "../rehearsal.ts";
import { body, data, makeEnv, registration, type Browser, type Env } from "./harness.ts";

let env: Env;
beforeEach(async () => {
  env = await makeEnv();
});

/** Registers, reads the emailed code, and signs this browser in to the group. */
async function registerAndSignIn(b: Browser, over: Record<string, unknown> = {}) {
  const reg = registration(over);
  const r = await b.post("/registrations", reg);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const v = await b.post("/access/verify", { challengeId: data(r).challengeId, code: env.mailer.codeFor(reg.contact.email) });
  expect(v.status, JSON.stringify(v.body)).toBe(200);
  return { reference: data(r).reference as string, groupId: (r.body as { id: string }).id };
}

async function passToken(b: Browser, attendeeId: string): Promise<string> {
  const r = await b.get(`/mine/attendees/${attendeeId}/pass`);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return data(r).token;
}

describe("graduation years", () => {
  it("offers 1948 to 2027 and refuses anything outside", async () => {
    const b = env.browser();
    const totals = await b.get("/public/batches");
    expect(body(totals).items).toHaveLength(80);
    expect(body(totals).items.at(-1).batch).toBe(1948);
    expect(body(totals).items[0].batch).toBe(2027);

    for (const batch of [1947, 2028]) {
      const r = await b.post("/registrations", registration({ contact: { ...registration().contact, batch } }));
      expect(r.status).toBe(422);
      expect(body(r).fields["contact.batch"]).toMatch(/1948 to 2027/);
    }
    for (const batch of [1948, 2027]) {
      const r = await b.post("/registrations", registration({ contact: { ...registration().contact, batch, email: `y${batch}@example.org` } }));
      expect(r.status, JSON.stringify(r.body)).toBe(200);
    }
  });
});

describe("registration", () => {
  it("registers two classmates for a contact who isn't coming: two people, two passes, nothing to pay", async () => {
    const b = env.browser();
    const r = await b.post("/registrations", registration());
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(data(r)).toMatchObject({ attendees: 2, passes: 2, review: 0, admissionCentavos: 0 });
    expect(data(r).reference).toMatch(/^SPCT-[0-9A-Z]{4}-[0-9A-Z]{4}$/);

    const counts = (await env.pg.query<{ groups: number; people: number; passes: number; admissions: number }>(
      `select (select count(*)::int from spct_private.registration_groups) groups,
              (select count(*)::int from spct_private.attendees) people,
              (select count(*)::int from spct_private.passes) passes,
              (select count(*)::int from spct_private.attendance) admissions`,
    )).rows[0];
    expect(counts).toEqual({ groups: 1, people: 2, passes: 2, admissions: 0 });
  });

  it("covers the contact alone, and the contact with classmates", async () => {
    const b = env.browser();
    const self = await b.post("/registrations", registration({ attending: true, classmates: undefined, contact: { ...registration().contact, email: "solo@example.org" } }));
    expect(data(self)).toMatchObject({ attendees: 1, passes: 1 });
    const both = await b.post("/registrations", registration({
      attending: true,
      classmates: [{ first: "Ria", last: "Santos" }],
      contact: { ...registration().contact, name: { first: "Lea", last: "Bautista" }, email: "lea@example.org" },
    }));
    expect(data(both)).toMatchObject({ attendees: 2, passes: 2 });
  });

  it("refuses an empty registration and more classmates than the limit", async () => {
    const b = env.browser();
    const empty = await b.post("/registrations", registration({ classmates: undefined }));
    expect(empty.status).toBe(422);
    expect(body(empty).fields.attending).toBeTruthy();

    const many = Array.from({ length: 11 }, (_, i) => ({ first: `Name${"abcdefghijk"[i]}`, last: "Example" }));
    const tooMany = await b.post("/registrations", registration({ classmates: many }));
    expect(tooMany.status).toBe(422);
    expect(body(tooMany).fields.classmates).toMatch(/up to 10/);
  });

  it("keeps accents and compound surnames, and rejects unknown fields", async () => {
    const b = env.browser();
    const ok = await b.post("/registrations", registration({
      attending: true,
      classmates: undefined,
      contact: { ...registration().contact, name: { first: "María José", last: "Dela Peña-O’Neil", suffix: "Jr." }, email: "mj@example.org" },
    }));
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    const extra = await b.post("/registrations", { ...registration(), price: 1500 });
    expect(extra.status).toBe(422);
    expect(body(extra).fields.price).toBeTruthy();
  });

  it("returns the same reference for a retried submission, and refuses a changed body under the same key", async () => {
    const b = env.browser();
    const first = await b.post("/registrations", registration(), { key: "retry-key-0000000001" });
    const again = await b.post("/registrations", registration(), { key: "retry-key-0000000001" });
    expect(again.status).toBe(200);
    expect(data(again).reference).toBe(data(first).reference);
    const groups = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.registration_groups")).rows[0].n;
    expect(groups).toBe(1);

    const changed = await b.post("/registrations", registration({ updates: true }), { key: "retry-key-0000000001" });
    expect(changed.status).toBe(422);
    expect(body(changed).code).toBe("idempotency_mismatch");
  });

  it("puts a similar name under review without telling the new registrant anything about the other record", async () => {
    await env.browser().post("/registrations", registration({ attending: true, classmates: undefined }));
    const other = env.browser();
    const r = await other.post("/registrations", registration({
      attending: true,
      classmates: undefined,
      contact: { ...registration().contact, name: { first: "ALEX", last: "Exámple" }, email: "someone.else@example.org" },
    }));
    expect(r.status).toBe(200);
    expect(data(r)).toEqual({ reference: data(r).reference, attendees: 1, passes: 0, review: 1, admissionCentavos: 0, challengeId: data(r).challengeId });
    expect(JSON.stringify(r.body)).not.toMatch(/alex@example|Davao/);
    const pending = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.duplicate_reviews where decision='pending'")).rows[0].n;
    expect(pending).toBe(1);
  });

  it("refuses registration while the event is still a draft", async () => {
    const closed = await makeEnv({ open: false });
    const r = await closed.browser().post("/registrations", registration());
    expect(r.status).toBe(409);
    expect(body(r).code).toBe("online_closed");
  });
});

describe("organizer access", () => {
  it("answers a code request the same way whether or not the group exists", async () => {
    const b = env.browser();
    const reg = await b.post("/registrations", registration());
    env.mailer.sent.length = 0;
    const real = await b.post("/access/request", { reference: data(reg).reference, email: "alex@example.org" });
    const fake = await b.post("/access/request", { reference: "SPCT-0000-0000", email: "nobody@example.org" });
    expect(real.status).toBe(200);
    expect(fake.status).toBe(200);
    expect(Object.keys(data(real))).toEqual(Object.keys(data(fake)));
    // Throttled: the code sent at registration was under a minute ago, so nothing new goes out.
    expect(env.mailer.sent).toHaveLength(0);
  });

  it("keeps the emailed code working when a repeated request is throttled", async () => {
    const b = env.browser();
    const reg = await b.post("/registrations", registration());
    const code = env.mailer.codeFor("alex@example.org");
    const again = await b.post("/access/request", { reference: data(reg).reference, email: "alex@example.org" });
    // A fresh id every time, so a repeat never reveals that the reference and email matched.
    expect(data(again).challengeId).not.toBe(data(reg).challengeId);
    const wrong = code === "000000" ? "111111" : "000000";
    // Wrong tries through either id count against the one code.
    for (let i = 0; i < 3; i++) expect((await b.post("/access/verify", { challengeId: data(reg).challengeId, code: wrong })).status).toBe(422);
    for (let i = 0; i < 2; i++) expect((await b.post("/access/verify", { challengeId: data(again).challengeId, code: wrong })).status).toBe(422);
    expect((await b.post("/access/verify", { challengeId: data(again).challengeId, code })).status).toBe(422);

    const other = env.browser();
    const reg2 = await other.post("/registrations", registration({ contact: { ...registration().contact, email: "pat@example.org" } }));
    const code2 = env.mailer.codeFor("pat@example.org");
    const again2 = await other.post("/access/request", { reference: data(reg2).reference, email: "pat@example.org" });
    expect((await other.post("/access/verify", { challengeId: data(again2).challengeId, code: code2 })).status).toBe(200);
    expect(other.organizer).toBeDefined();
  });

  it("shows a verified organizer only their own group", async () => {
    const mine = env.browser();
    await registerAndSignIn(mine);
    const theirs = env.browser();
    await registerAndSignIn(theirs, { contact: { ...registration().contact, name: { first: "Kim", last: "Other" }, email: "kim@example.org" }, classmates: [{ first: "Lou", last: "Other" }] });

    const myView = data(await mine.get("/mine"));
    expect(myView.attendees.map((a: { name: string }) => a.name)).toEqual(["Sam Example", "Jo Example"]);
    expect(myView.contact.email).toBe("alex@example.org");

    const theirAttendee = data(await theirs.get("/mine")).attendees[0].id;
    const peek = await mine.get(`/mine/attendees/${theirAttendee}/pass`);
    expect(peek.status).toBe(404);
  });

  it("refuses a wrong, an expired and a used code, and locks after five wrong tries", async () => {
    const b = env.browser();
    const r = await b.post("/registrations", registration());
    const challengeId = data(r).challengeId;
    const code = env.mailer.codeFor("alex@example.org");
    const wrong = code === "000000" ? "111111" : "000000";

    for (let i = 0; i < 5; i++) expect((await b.post("/access/verify", { challengeId, code: wrong })).status).toBe(422);
    const locked = await b.post("/access/verify", { challengeId, code });
    expect(locked.status).toBe(422);
    expect(b.organizer).toBeUndefined();

    env.clock.now = new Date(env.clock.now.getTime() + 2 * 60_000);
    const again = await b.post("/access/request", { reference: data(r).reference, email: "alex@example.org" });
    const fresh = env.mailer.codeFor("alex@example.org");
    env.clock.now = new Date(env.clock.now.getTime() + 11 * 60_000);
    expect((await b.post("/access/verify", { challengeId: data(again).challengeId, code: fresh })).status).toBe(422);

    env.clock.now = new Date(env.clock.now.getTime() + 2 * 60_000);
    const third = await b.post("/access/request", { reference: data(r).reference, email: "alex@example.org" });
    const good = env.mailer.codeFor("alex@example.org");
    expect((await b.post("/access/verify", { challengeId: data(third).challengeId, code: good })).status).toBe(200);
    const used = env.browser();
    expect((await used.post("/access/verify", { challengeId: data(third).challengeId, code: good })).status).toBe(422);
  });

  it("ends access on logout", async () => {
    const b = env.browser();
    await registerAndSignIn(b);
    const token = b.organizer;
    expect((await b.post("/logout")).status).toBe(200);
    expect(b.organizer).toBeUndefined();
    b.organizer = token;
    expect((await b.get("/mine")).status).toBe(401);
  });

  it("lets an organizer add a classmate up to the limit, and no further", async () => {
    const b = env.browser();
    const eight = Array.from({ length: 8 }, (_, i) => ({ first: `Pat${"abcdefgh"[i]}`, last: "Example" }));
    await registerAndSignIn(b, { classmates: eight });
    expect((await b.post("/mine/classmates", { first: "Ninth", last: "Example" })).status).toBe(200);
    expect((await b.post("/mine/classmates", { first: "Tenth", last: "Example" })).status).toBe(200);
    const eleventh = await b.post("/mine/classmates", { first: "Eleventh", last: "Example" });
    expect(eleventh.status).toBe(409);
    expect(body(eleventh).code).toBe("classmate_limit");
  });
});

describe("passes and the gate", () => {
  it("reissuing a pass stops the old QR and doesn't change the headcount", async () => {
    const org = env.browser();
    await registerAndSignIn(org);
    const sam = data(await org.get("/mine")).attendees[0].id;
    const oldToken = await passToken(org, sam);

    const desk = await env.staff("registration_committee");
    expect((await desk.post(`/attendees/${sam}/passes`)).status).toBe(200);
    const newToken = await passToken(org, sam);
    expect(newToken).not.toBe(oldToken);

    const gate = await env.staff("attendance_committee");
    const stale = await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: oldToken });
    expect(stale.status).toBe(409);
    expect(body(stale).code).toBe("pass_revoked");
    expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: newToken })).status).toBe(200);
    const batch = body(await env.browser().get("/public/batches")).items.find((i: { batch: number }) => i.batch === 2002);
    expect(batch).toEqual({ batch: 2002, registered: 2, present: 1 });
  });

  it("admits a pass once: a second scan at another gate returns the first arrival", async () => {
    const org = env.browser();
    await registerAndSignIn(org);
    const sam = data(await org.get("/mine")).attendees[0].id;
    const token = await passToken(org, sam);
    const gateA = await env.staff("attendance_committee", { name: "Gate A" });
    const gateB = await env.staff("attendance_committee", { name: "Gate B" });

    const [a, b] = await Promise.all([
      gateA.post("/attendance", { stationId: MAIN_ENTRANCE, token }),
      gateB.post("/attendance", { stationId: GATE_2, token }),
    ]);
    const outcomes = [data(a).outcome, data(b).outcome].sort();
    expect(outcomes).toEqual(["admitted", "already"]);
    expect(data(a).arrivedAt).toBe(data(b).arrivedAt);
    expect(data(a).station).toBe(data(b).station);
    const present = (await env.pg.query<{ n: number }>("select count(*)::int n from spct_private.attendance where void_at is null")).rows[0].n;
    expect(present).toBe(1);
  });

  it("voids an arrival with a reason, readmits, and keeps the history", async () => {
    const org = env.browser();
    await registerAndSignIn(org);
    const sam = data(await org.get("/mine")).attendees[0].id;
    const gate = await env.staff("attendance_committee");
    const first = await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: sam });
    expect(data(first).outcome).toBe("admitted");

    const noReason = await gate.post(`/attendance/${(first.body as { id: string }).id}/void`, {});
    expect(noReason.status).toBe(422);
    expect((await gate.post(`/attendance/${(first.body as { id: string }).id}/void`, { reason: "Scanned the wrong person" })).status).toBe(200);
    expect(data(await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: sam })).outcome).toBe("admitted");

    const admin = await env.staff("event_administrator");
    const details = data(await admin.get(`/attendees/${sam}`));
    expect(details.attendance).toHaveLength(2);
    expect(details.attendance[0].reason).toBe("Scanned the wrong person");
    const batch = body(await env.browser().get("/public/batches")).items.find((i: { batch: number }) => i.batch === 2002);
    expect(batch.present).toBe(1);
  });

  it("registers a walk-in with no email and admits them in one step", async () => {
    const gate = await env.staff("attendance_committee");
    const r = await gate.post("/walk-ins", { name: { first: "Wally", last: "Walker" }, batch: 1990, consentVersion: "draft-1", stationId: MAIN_ENTRANCE, checkIn: true });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(data(r)).toMatchObject({ status: "active", admitted: true });
    const batch = body(await env.browser().get("/public/batches")).items.find((i: { batch: number }) => i.batch === 1990);
    expect(batch).toEqual({ batch: 1990, registered: 1, present: 1 });
  });

  it("doesn't admit someone waiting in duplicate review until staff mark them distinct", async () => {
    await env.browser().post("/registrations", registration({ attending: true, classmates: undefined }));
    const gate = await env.staff("attendance_committee");
    const walk = await gate.post("/walk-ins", { name: { first: "Alex", last: "Example" }, batch: 2002, consentVersion: "draft-1", stationId: MAIN_ENTRANCE, checkIn: true });
    expect(data(walk)).toMatchObject({ status: "review", admitted: false });

    const desk = await env.staff("registration_committee");
    const dupes = body(await desk.get("/duplicates")).items;
    expect(dupes).toHaveLength(1);
    expect((await desk.post(`/duplicates/${dupes[0].id}/resolve`, { decision: "distinct", reason: "Different people, checked ID" })).status).toBe(200);
    const admitted = await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: data(walk).attendeeId });
    expect(data(admitted).outcome).toBe("admitted");
  });
});

describe("staff access", () => {
  it("requires the MFA step and an assignment, and links an invited account on first login", async () => {
    const b = env.browser();
    const { authUserId } = await (await import("../rehearsal.ts")).addRehearsalStaff(env.pg, env.cfg.lookupKey, { email: "mfa@example.org", name: "MFA", role: "auditor" });
    const aal1 = await b.post("/staff/login", undefined, { bearer: `test:${authUserId}:mfa@example.org:aal1` });
    expect(aal1.status).toBe(403);
    expect(body(aal1).code).toBe("mfa_required");

    const stranger = await b.post("/staff/login", undefined, { bearer: `test:${crypto.randomUUID()}:stranger@example.org:aal2` });
    expect(body(stranger).code).toBe("not_staff");

    const { hmac } = await import("../../supabase/functions/_shared/spct/crypto.ts");
    const staffId = crypto.randomUUID();
    await env.pg.query("insert into spct_private.staff (id, email_key, display_name, status) values ($1, $2, 'Invited', 'invited')", [staffId, await hmac(env.cfg.lookupKey, "email:invited@example.org")]);
    await env.pg.query("insert into spct_private.assignments (event_id, id, staff_id, role_code) values ('10000000-0000-4000-8000-000000000001', $1, $2, 'auditor')", [crypto.randomUUID(), staffId]);
    const newAuthId = crypto.randomUUID();
    await env.pg.query("insert into auth.users (id, email) values ($1, 'invited@example.org')", [newAuthId]);
    const invited = await b.post("/staff/login", undefined, { bearer: `test:${newAuthId}:Invited@Example.org:aal2` });
    expect(invited.status, JSON.stringify(invited.body)).toBe(200);
    const linked = (await env.pg.query<{ status: string; auth_user_id: string }>("select status, auth_user_id from spct_private.staff where id = $1", [staffId])).rows[0];
    expect(linked).toEqual({ status: "active", auth_user_id: newAuthId });
  });

  it("checks permissions on the server, whatever the screen shows", async () => {
    const gate = await env.staff("attendance_committee");
    expect((await gate.post("/attendees", registration())).status).toBe(403);
    expect((await gate.get("/duplicates")).status).toBe(403);
    const anonymous = env.browser();
    expect((await anonymous.get("/attendees")).status).toBe(401);
  });

  it("masks contact details without the contact permission", async () => {
    const org = env.browser();
    await registerAndSignIn(org, { attending: true, classmates: undefined });
    const alex = data(await org.get("/mine")).attendees[0].id;
    const auditor = await env.staff("auditor");
    const seen = data(await auditor.get(`/attendees/${alex}`));
    expect(seen.contact).toBeUndefined();
    expect(seen.group.email).toBeUndefined();
    const desk = await env.staff("registration_committee");
    expect(data(await desk.get(`/attendees/${alex}`)).contact.email).toBe("alex@example.org");
  });

  it("limits a batch coordinator to their year, and to names", async () => {
    await env.browser().post("/registrations", registration());
    await env.browser().post("/registrations", registration({ contact: { ...registration().contact, batch: 1995, email: "b95@example.org" }, classmates: [{ first: "Nine", last: "Five" }] }));
    const coordinator = await env.staff("batch_coordinator", { batch: 1995 });
    const list = body(await coordinator.get("/attendees"));
    expect(list.total).toBe(1);
    expect(list.items[0]).toEqual({ id: list.items[0].id, name: "Nine Five", batch: 1995 });
    const other = (await env.pg.query<{ id: string }>("select id from spct_private.attendees where batch_year = 2002 limit 1")).rows[0].id;
    expect((await coordinator.get(`/attendees/${other}`)).status).toBe(404);
  });

  it("keeps events apart: another event's ids and sessions don't work here", async () => {
    await env.pg.query(
      `insert into spct_private.events (id, slug, title, venue, starts_at, host_batch, host_label, max_batch, state, settings)
       values ('10000000-0000-4000-8000-000000000002', 'homecoming-2028', 'Next', 'SPCT', '2028-05-21T15:00:00+08:00', 2003, 'Host', 2028, 'live',
               '{"online":true,"gate":true,"walk":true}')`,
    );
    const org = env.browser();
    await registerAndSignIn(org);
    const sam = data(await org.get("/mine")).attendees[0].id;
    const admin = await env.staff("event_administrator");

    const elsewhere = env.browser("homecoming-2028");
    elsewhere.staffToken = admin.staffToken;
    elsewhere.organizer = org.organizer;
    expect((await elsewhere.get(`/attendees/${sam}`)).status).toBe(401);
    expect((await elsewhere.get("/mine")).status).toBe(401);
  });

  it("refuses a replayed envelope", async () => {
    const b = env.browser();
    expect((await b.call("GET", "/public", undefined, { nonce: "11111111-1111-4111-8111-111111111111" })).status).toBe(200);
    const replay = await b.call("GET", "/public", undefined, { nonce: "11111111-1111-4111-8111-111111111111" });
    expect(replay.status).toBe(401);
    expect(body(replay).code).toBe("replayed");
  });
});
