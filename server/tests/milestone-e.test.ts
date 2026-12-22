// @vitest-environment node
// Milestone E (docs/Acceptance.md, "Hardening and ownership review", item 3): staff onboarding and
// revocation, nobody locking everyone out, versioned settings, and staff corrections to a person.
import { beforeEach, describe, expect, it } from "vitest";
import { EVENT_ID, MAIN_ENTRANCE } from "../rehearsal.ts";
import { body, data, makeEnv, registration, type Browser, type Env } from "./harness.ts";

let env: Env;
beforeEach(async () => {
  env = await makeEnv();
});

async function registerAndSignIn(b: Browser, over: Record<string, unknown> = {}) {
  const reg = registration(over);
  const r = await b.post("/registrations", reg);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const v = await b.post("/access/verify", { challengeId: data(r).challengeId, code: env.mailer.codeFor(reg.contact.email) });
  expect(v.status, JSON.stringify(v.body)).toBe(200);
}

/** Signs in through Supabase Auth's stand-in, as a first login after an invitation would. */
async function firstLogin(email: string) {
  let auth = (await env.pg.query<{ id: string }>("select id from auth.users where email = $1", [email])).rows[0]?.id;
  if (!auth) {
    auth = crypto.randomUUID();
    await env.pg.query("insert into auth.users (id, email) values ($1, $2)", [auth, email]);
  }
  const b = env.browser();
  const r = await b.post("/staff/login", undefined, { bearer: `test:${auth}:${email}:aal2` });
  return { b, r };
}

async function staffRow(admin: Browser, name: string) {
  const list = body(await admin.get(`/staff?q=${encodeURIComponent(name)}`));
  return list.items.find((s: { name: string }) => s.name === name);
}

describe("staff onboarding and revocation", () => {
  it("invites, links on first login, grants and revokes a role, and ends the sessions of a locked account", async () => {
    const admin = await env.staff("super_administrator", { name: "Ana Admin" });

    const invite = await admin.post("/staff", { name: "Ben Cashier", email: "  Ben.Cashier@Example.org " });
    expect(invite.status, JSON.stringify(invite.body)).toBe(200);
    expect(body(invite)).toMatchObject({ status: "invited", data: { existing: false } });
    const benId = body(invite).id;

    // Listed here with the readable email, no role yet, and never signed in.
    let ben = await staffRow(admin, "Ben Cashier");
    expect(ben).toMatchObject({ id: benId, email: "ben.cashier@example.org", status: "invited", linked: false, roles: [], invitedBy: "Ana Admin" });

    // Without a role the first login is refused, and still links nothing.
    expect((await firstLogin("ben.cashier@example.org")).r.status).toBe(403);

    // A second invitation for the same address reuses the account.
    const again = await admin.post("/staff", { name: "Someone Else", email: "ben.cashier@example.org" });
    expect(body(again)).toMatchObject({ id: benId, data: { existing: true, name: "Ben Cashier" } });

    // Role checks: batch only for coordinators, inside the event's years, never twice.
    expect((await admin.post("/assignments", { staffId: benId, role: "batch_coordinator" })).status).toBe(422);
    expect((await admin.post("/assignments", { staffId: benId, role: "cashier", batch: 2002 })).status).toBe(422);
    expect((await admin.post("/assignments", { staffId: benId, role: "batch_coordinator", batch: 2030 })).status).toBe(422);
    expect((await admin.post("/assignments", { staffId: benId, role: "nobody" })).status).toBe(422);
    const grant = await admin.post("/assignments", { staffId: benId, role: "cashier" });
    expect(grant.status, JSON.stringify(grant.body)).toBe(200);
    expect((await admin.post("/assignments", { staffId: benId, role: "cashier" })).status).toBe(409);

    const { b: benBrowser, r: login } = await firstLogin("ben.cashier@example.org");
    expect(login.status, JSON.stringify(login.body)).toBe(200);
    expect(data(await benBrowser.get("/profile")).roles).toEqual(["cashier"]);
    ben = await staffRow(admin, "Ben Cashier");
    expect(ben).toMatchObject({ status: "active", linked: true, activeSessions: 1 });
    expect(ben.roles).toEqual([expect.objectContaining({ role: "cashier", roleName: "Cashier" })]);
    // A cashier can't manage users.
    expect((await benBrowser.get("/staff")).status).toBe(403);

    // Locking needs the version and a reason, ends Ben's session at once, and is audited.
    expect((await admin.patch(`/staff/${benId}`, { status: "locked", reason: "Lost phone" })).status).toBe(428);
    expect((await admin.patch(`/staff/${benId}`, { status: "locked", reason: "Lost phone" }, { ifMatch: ben.version + 5 })).status).toBe(412);
    expect((await admin.patch(`/staff/${benId}`, { status: "locked" }, { ifMatch: ben.version })).status).toBe(422);
    const lock = await admin.patch(`/staff/${benId}`, { status: "locked", reason: "Lost phone" }, { ifMatch: ben.version });
    expect(lock.status, JSON.stringify(lock.body)).toBe(200);
    expect(body(lock)).toMatchObject({ status: "locked", data: { sessionsEnded: 1 } });
    expect((await benBrowser.get("/profile")).status).toBe(401);
    expect((await firstLogin("ben.cashier@example.org")).r.status).toBe(403);
    // A locked account can't be given another role until it is reactivated.
    expect((await admin.post("/assignments", { staffId: benId, role: "auditor" })).status).toBe(409);

    // Reactivated (they had signed in, so straight to active); signs in again.
    const reactivate = await admin.patch(`/staff/${benId}`, { status: "active", reason: "Phone found" }, { ifMatch: body(lock).version });
    expect(body(reactivate).status).toBe("active");
    const { b: benAgain } = await firstLogin("ben.cashier@example.org");
    expect((await benAgain.get("/profile")).status).toBe(200);

    // Removing the last role ends their sessions in this event.
    const revoke = await admin.delete(`/assignments/${body(grant).id}`, { ifMatch: 1 });
    expect(revoke.status, JSON.stringify(revoke.body)).toBe(200);
    expect(data(revoke).sessionsEnded).toBe(1);
    expect((await benAgain.get("/profile")).status).toBe(401);

    const actions = body(await admin.get("/audit?pageSize=50")).items.map((e: { activity: string }) => e.activity);
    expect(actions).toEqual(expect.arrayContaining(["Staff invited", "Role granted", "Staff locked", "Staff reactivated", "Role revoked"]));
    const locked = body(await admin.get("/audit?pageSize=50")).items.find((e: { activity: string }) => e.activity === "Staff locked");
    expect(locked.reason).toBe("Lost phone");
  });

  it("never lets the event lose its last user and settings administrator", async () => {
    const admin = await env.staff("super_administrator", { name: "Only Admin" });
    const me = await staffRow(admin, "Only Admin");
    // Not on yourself, and not the last holder's role.
    expect(body(await admin.patch(`/staff/${me.id}`, { status: "disabled", reason: "x" }, { ifMatch: me.version })).code).toBe("own_account");
    const last = await admin.delete(`/assignments/${me.roles[0].assignmentId}`, { ifMatch: 1 });
    expect(last.status).toBe(409);
    expect(body(last).code).toBe("last_administrator");

    // With a second administrator, either can be removed, but not both.
    const second = await env.staff("super_administrator", { name: "Second Admin" });
    const two = await staffRow(admin, "Second Admin");
    expect((await admin.delete(`/assignments/${two.roles[0].assignmentId}`, { ifMatch: 1 })).status).toBe(200);
    expect((await second.get("/staff")).status).toBe(401);
    expect((await admin.delete(`/assignments/${me.roles[0].assignmentId}`, { ifMatch: 1 })).status).toBe(409);
  });

  it("keeps administrator roles with super administrators, and accounts in other events with their own administrators", async () => {
    const admin = await env.staff("super_administrator");
    const eventAdmin = await env.staff("event_administrator");
    // event_administrator has no `users` in the kit's matrix: user management stays with super administrators.
    expect((await eventAdmin.get("/staff")).status).toBe(403);
    expect((await eventAdmin.post("/staff", { name: "X", email: "x@example.org" })).status).toBe(403);

    // Someone who also works in another event is locked there by its administrators, not from here.
    await env.pg.query(
      `insert into spct_private.events (id, slug, title, venue, starts_at, host_batch, host_label, max_batch, state)
       values ('10000000-0000-4000-8000-000000000002', 'homecoming-2028', 'Next', 'SPCT', '2028-05-21T15:00:00+08:00', 2003, 'Host', 2028, 'live')`,
    );
    const shared = await env.staff("cashier", { name: "Cara Shared" });
    void shared;
    const cara = await staffRow(admin, "Cara Shared");
    await env.pg.query(
      "insert into spct_private.assignments (event_id, id, staff_id, role_code) values ('10000000-0000-4000-8000-000000000002', $1, $2, 'cashier')",
      [crypto.randomUUID(), cara.id],
    );
    const refused = await admin.patch(`/staff/${cara.id}`, { status: "disabled", reason: "Left" }, { ifMatch: cara.version });
    expect(refused.status).toBe(403);
    // Removing their role here is always possible.
    expect((await admin.delete(`/assignments/${cara.roles[0].assignmentId}`, { ifMatch: 1 })).status).toBe(200);
    // The other event's assignment stays.
    const other = await env.pg.query("select 1 from spct_private.assignments where staff_id = $1", [cara.id]);
    expect(other.rows).toHaveLength(1);
  });

  it("lists and revokes staff sessions, never organizer sessions", async () => {
    const admin = await env.staff("super_administrator", { name: "Ana Admin" });
    const gate = await env.staff("attendance_committee", { name: "Gio Gate" });
    const org = env.browser();
    await registerAndSignIn(org);

    const sessions = body(await admin.get("/sessions?status=open"));
    expect(sessions.items.map((s: { name: string }) => s.name).sort()).toEqual(["Ana Admin", "Gio Gate"]);
    const own = sessions.items.find((s: { name: string }) => s.name === "Ana Admin");
    expect(own.current).toBe(true);
    const gio = sessions.items.find((s: { name: string }) => s.name === "Gio Gate");
    expect((await admin.delete(`/sessions/${gio.id}`)).status).toBe(428);
    expect((await admin.delete(`/sessions/${gio.id}`, { ifMatch: 1 })).status).toBe(200);
    expect((await gate.get("/profile")).status).toBe(401);
    expect(body(await admin.get("/sessions?status=revoked")).items.map((s: { name: string }) => s.name)).toEqual(["Gio Gate"]);
    // The organizer is still signed in.
    expect((await org.get("/mine")).status).toBe(200);
  });
});

describe("my profile", () => {
  it("changes the display name only; the sign-in email stays with Supabase Auth", async () => {
    const me = await env.staff("cashier", { name: "Dina" });
    const details = await me.get("/profile/details");
    expect(details.status, JSON.stringify(details.body)).toBe(200);
    const { email, roles } = data(details);
    expect(email).toMatch(/^cashier\..+@example\.org$/);
    expect(roles).toEqual([{ name: "Cashier" }]);
    const version = body(details).version;

    expect((await me.patch("/profile", { name: "Dina Cruz", email })).status).toBe(428);
    const other = await me.patch("/profile", { name: "Dina Cruz", email: "someone@example.org" }, { ifMatch: version });
    expect(other.status).toBe(422);
    expect(body(other).fields.email).toBeTruthy();
    const ok = await me.patch("/profile", { name: "Dina Cruz", email: email.toUpperCase() }, { ifMatch: version });
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(data(await me.get("/profile")).name).toBe("Dina Cruz");
    expect((await me.patch("/profile", { name: "Dina C.", email }, { ifMatch: version })).status).toBe(412);
  });
});

describe("event settings", () => {
  it("changes only what is sent, against the event version, validates every key and keeps the switches honest", async () => {
    const admin = await env.staff("super_administrator");
    expect((await (await env.staff("event_administrator")).get("/settings")).status).toBe(403);
    const s = await admin.get("/settings");
    expect(s.status).toBe(200);
    const version = body(s).version;
    expect(data(s).settings).toMatchObject({ online: true, classmate_limit: 10 });
    expect(data(s).event).toMatchObject({ state: "live", minBatch: 1948, maxBatch: 2027 });

    // Every problem named at once; nothing outside the list.
    const bad = await admin.patch("/settings", {
      settings: { online: "yes", classmate_limit: 0, payment_methods: ["card"], online_until: "tomorrow", admission_centavos: 50000 },
      event: { minBatch: 1900 },
    }, { ifMatch: version });
    expect(bad.status).toBe(422);
    expect(Object.keys(body(bad).fields).sort()).toEqual([
      "event.minBatch", "settings.admission_centavos", "settings.classmate_limit", "settings.online", "settings.online_until", "settings.payment_methods",
    ]);

    expect((await admin.patch("/settings", { settings: { online: false } })).status).toBe(428);
    const closed = await admin.patch("/settings", { settings: { online: false, classmate_limit: 3 } }, { ifMatch: version });
    expect(closed.status, JSON.stringify(closed.body)).toBe(200);
    expect(body(closed).version).toBe(version + 1);
    expect(data(closed).settings).toMatchObject({ online: false, classmate_limit: 3, gate: true });
    // Registration is closed for the public at once.
    expect((await env.browser().post("/registrations", registration())).status).toBe(409);
    // A second editor with the old version is told to reload.
    expect((await admin.patch("/settings", { settings: { online: true } }, { ifMatch: version })).status).toBe(412);

    // A window must end after it starts; the event moves only forward (or reopens from closed).
    const v2 = body(closed).version;
    const window = await admin.patch("/settings", { settings: { online_from: "2027-03-01T00:00:00+08:00", online_until: "2027-02-01T00:00:00+08:00" } }, { ifMatch: v2 });
    expect(window.status).toBe(422);
    expect((await admin.patch("/settings", { event: { state: "draft" } }, { ifMatch: v2 })).status).toBe(409);
    const close = await admin.patch("/settings", { event: { state: "closed" } }, { ifMatch: v2 });
    expect(data(close).event).toMatchObject({ state: "closed", nextStates: ["live", "archived"] });

    const entry = body(await admin.get("/audit?pageSize=50")).items.find((e: { activity: string }) => e.activity === "Settings changed");
    expect(entry).toBeTruthy();
    // Nothing changes when nothing differs: no new version, no audit entry.
    const same = await admin.patch("/settings", { event: { state: "closed" } }, { ifMatch: body(close).version });
    expect(body(same).version).toBe(body(close).version);
  });
});

describe("staff corrections", () => {
  async function samAndJo() {
    const org = env.browser();
    await registerAndSignIn(org);
    const people = data(await org.get("/mine")).attendees as Array<{ id: string; name: string }>;
    return { org, sam: people[0].id, jo: people[1].id };
  }

  it("corrects a name against the version; a new match goes to review and the pass is kept", async () => {
    const { sam } = await samAndJo();
    const desk = await env.staff("event_administrator");
    const before = await desk.get(`/attendees/${sam}`);
    const version = body(before).version;
    // A batch coordinator sees only the name and batch, but with the status and version a correction needs.
    const coordinator = await env.staff("batch_coordinator", { batch: data(before).batch });
    const summary = await coordinator.get(`/attendees/${sam}`);
    expect(summary.status).toBe(200);
    expect(body(summary)).toMatchObject({ id: sam, version, data: { name: data(before).displayName, batch: data(before).batch, status: "active" } });
    expect(data(summary).contact).toBeUndefined();

    expect((await (await env.staff("attendance_committee")).patch(`/attendees/${sam}`, { first: "Samuel", last: "Example" }, { ifMatch: version })).status).toBe(403);
    expect((await desk.patch(`/attendees/${sam}`, { first: "Samuel", last: "Example" })).status).toBe(428);
    const invalid = await desk.patch(`/attendees/${sam}`, { first: "S4m", last: "Example" }, { ifMatch: version });
    expect(invalid.status).toBe(422);
    // Field names are the body's own keys, so the form can put the message on the field.
    expect(Object.keys(body(invalid).fields)).toEqual(["first"]);
    const fixed = await desk.patch(`/attendees/${sam}`, { first: "Samuel", last: "Example", city: "Davao City" }, { ifMatch: version });
    expect(fixed.status, JSON.stringify(fixed.body)).toBe(200);
    expect(data(fixed)).toEqual({ changed: ["first", "city"], reviews: 0 });
    expect(data(await desk.get(`/attendees/${sam}`)).displayName).toBe("Samuel Example");

    // Renamed to Jo's name: a pending review, both keep their status and passes.
    const clash = await desk.patch(`/attendees/${sam}`, { first: "Jo", last: "Example" }, { ifMatch: body(fixed).version });
    expect(data(clash).reviews).toBe(1);
    expect(data(await desk.get(`/attendees/${sam}`))).toMatchObject({ status: "active", pass: expect.anything() });
    expect(body(await desk.get("/duplicates")).items).toHaveLength(1);
  });

  it("cancels (never after check-in) and restores with a new pass inside the classmate limit", async () => {
    const { org, sam, jo } = await samAndJo();
    const desk = await env.staff("event_administrator");
    const gate = await env.staff("attendance_committee");
    const version = (id: string) => desk.get(`/attendees/${id}`).then((r) => body(r).version);

    // Jo has arrived: can't be cancelled.
    expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: jo })).status).toBe(200);
    const arrived = await desk.post(`/attendees/${jo}/cancel`, { reason: "Asked" }, { ifMatch: await version(jo) });
    expect(body(arrived).code).toBe("already_arrived");

    const oldPass = data(await org.get(`/mine/attendees/${sam}/pass`)).token;
    expect((await desk.post(`/attendees/${sam}/cancel`, {}, { ifMatch: await version(sam) })).status).toBe(422);
    const cancel = await desk.post(`/attendees/${sam}/cancel`, { reason: "Can't come" }, { ifMatch: await version(sam) });
    expect(cancel.status, JSON.stringify(cancel.body)).toBe(200);
    expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: oldPass })).status).not.toBe(200);
    expect((await desk.post(`/attendees/${jo}/restore`, { reason: "x" }, { ifMatch: await version(jo) })).status).toBe(409);

    // The group filled its places meanwhile: restoring would pass the limit.
    const admin = await env.staff("super_administrator");
    const s = body(await admin.get("/settings"));
    await admin.patch("/settings", { settings: { classmate_limit: 1 } }, { ifMatch: s.version });
    const full = await desk.post(`/attendees/${sam}/restore`, { reason: "Coming after all" }, { ifMatch: await version(sam) });
    expect(body(full).code).toBe("classmate_limit");
    await admin.patch("/settings", { settings: { classmate_limit: 10 } }, { ifMatch: s.version + 1 });

    const restore = await desk.post(`/attendees/${sam}/restore`, { reason: "Coming after all" }, { ifMatch: await version(sam) });
    expect(restore.status, JSON.stringify(restore.body)).toBe(200);
    expect(body(restore)).toMatchObject({ status: "active", data: { pass: true } });
    const newPass = data(await org.get(`/mine/attendees/${sam}/pass`)).token;
    expect(newPass).not.toBe(oldPass);
    expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: oldPass })).status).not.toBe(200);
    expect((await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: newPass })).status).toBe(200);
  });

  it("cancelling one side of a likely duplicate releases the other with a pass", async () => {
    const first = env.browser();
    await registerAndSignIn(first);
    const second = env.browser();
    await registerAndSignIn(second, { contact: { ...registration().contact, email: "other@example.org", name: { first: "Lee", last: "Other" } } });
    // Both of the second group's classmates match the first group's: two reviews.
    const theirs = data(await second.get("/mine")).attendees as Array<{ id: string; name: string; status: string }>;
    expect(theirs.map((a) => a.status)).toEqual(["review", "review"]);
    const dup = theirs.find((a) => a.name.startsWith("Sam"))!;
    const original = (data(await first.get("/mine")).attendees as Array<{ id: string; name: string }>).find((a) => a.name.startsWith("Sam"))!.id;
    const desk = await env.staff("event_administrator");
    const cancel = await desk.post(`/attendees/${original}/cancel`, { reason: "Registered twice" }, { ifMatch: body(await desk.get(`/attendees/${original}`)).version });
    expect(cancel.status, JSON.stringify(cancel.body)).toBe(200);
    expect(data(await desk.get(`/attendees/${dup.id}`)).status).toBe("active");
    expect((await second.get(`/mine/attendees/${dup.id}/pass`)).status).toBe(200);
    // Jo's pair is still for a reviewer.
    expect(body(await desk.get("/duplicates")).items).toHaveLength(1);
  });
});

it("keeps assignments, sessions and settings inside their event", async () => {
  const admin = await env.staff("super_administrator");
  const rows = await env.pg.query<{ event_id: string }>("select distinct event_id from spct_private.assignments");
  expect(rows.rows.map((r) => r.event_id)).toEqual([EVENT_ID]);
  const elsewhere = env.browser("homecoming-2028");
  elsewhere.staffToken = admin.staffToken;
  expect((await elsewhere.get("/staff")).status).not.toBe(200);
});
