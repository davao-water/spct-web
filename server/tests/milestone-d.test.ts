// @vitest-environment node
// Milestone D acceptance (docs/Acceptance.md, "CMS, email and reporting") on the checked-in migrations,
// in PGlite. The worker runs here by hand with the test clock, exactly as Supabase Cron would run it.
import { beforeEach, describe, expect, it } from "vitest";
import type { Mailer, OutgoingMail } from "../../supabase/functions/_shared/spct/mail.ts";
import { REPORT_KEYS } from "../../supabase/functions/_shared/spct/reports.ts";
import { claimJobs, LEASE_MS, recordProviderEvents, runWorker } from "../../supabase/functions/_shared/spct/worker.ts";
import { hmac } from "../../supabase/functions/_shared/spct/crypto.ts";
import { cipherContext } from "../../supabase/functions/_shared/spct/people.ts";
import { EVENT_ID, EVENT_SLUG, MAIN_ENTRANCE, stockForRehearsal } from "../rehearsal.ts";
import { body, data, makeEnv, registration, type Browser, type Env } from "./harness.ts";

let env: Env;
beforeEach(async () => {
  env = await makeEnv();
});

const MIN = 60_000;
const HOUR = 60 * MIN;
const letters = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghijklmnopqrstuvwxyz"[b % 26]).join("");
const unique = () => `Q${letters()}`;
const at = (iso: string) => {
  env.clock.now = new Date(iso);
};
const later = (ms: number) => {
  env.clock.now = new Date(env.clock.now.getTime() + ms);
};
const worker = (mailer: Mailer = env.mailer) =>
  runWorker({ db: env.db, cfg: env.cfg, mailer, now: () => env.clock.now, random: () => 0 }, EVENT_SLUG, 50);
const iso = (offset = 0) => new Date(env.clock.now.getTime() + offset).toISOString();

// ── Website content ──────────────────────────────────────────────────────────

async function publicTitles(section: string): Promise<string[]> {
  const r = await env.browser().get("/public/content");
  expect(r.status).toBe(200);
  return (data(r).sections[section] as Array<{ title: string }>).map((e) => e.title);
}

async function draft(by: Browser, section: string, payload: Record<string, unknown>, position = 1) {
  const r = await by.post("/content", { section, payload, position });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { id: string; version: number; data: { revision: number } };
}

describe("website content", () => {
  it("schedules, publishes and expires an announcement; the public site never shows it early, late or archived", async () => {
    const cms = await env.staff("content_manager");
    const a = await draft(cms, "announcements", { title: "Gate opens early", body: "**Bring** your pass. See the [FAQs](/spct/alumni/faqs).", group: "Event day" });
    expect(await publicTitles("announcements")).not.toContain("Gate opens early");

    // Scheduled an hour ahead, expiring two hours after that.
    const pub = await cms.post(`/content/${a.id}/publish`, { revision: 1, publishAt: iso(HOUR), endAt: iso(3 * HOUR) }, { ifMatch: a.version });
    expect(pub.status, JSON.stringify(pub.body)).toBe(200);
    expect(body(pub).status).toBe("scheduled");
    expect(await publicTitles("announcements")).not.toContain("Gate opens early");
    const listed = body(await cms.get("/content?section=announcements")).items[0];
    expect(listed).toMatchObject({ id: a.id, state: "scheduled", scheduled: { revision: 1 } });

    // Due: shown at once, whether or not the worker has run; the worker then records it as live.
    later(HOUR);
    expect(await publicTitles("announcements")).toContain("Gate opens early");
    expect((await worker()).activated).toBe(1);
    const { rows: [live] } = await env.pg.query<{ state: string }>("select state from spct_private.content_versions where item_id = $1", [a.id]);
    expect(live.state).toBe("live");

    // Expired: gone at once, and the worker retires it.
    later(2 * HOUR);
    expect(await publicTitles("announcements")).not.toContain("Gate opens early");
    expect((await worker()).expired).toBe(1);
    const cms2 = await env.staff("content_manager");
    expect(body(await cms2.get("/content?section=announcements")).items[0].state).toBe("expired");

    // Restore as a draft (a new revision), publish now, then archive: off the site, every revision kept.
    const item = data(await cms2.get(`/content/${a.id}`));
    const v = (await cms2.get(`/content/${a.id}`)).body as { version: number };
    const revised = await cms2.patch(`/content/${a.id}`, { section: "announcements", payload: { ...item.revisions[0].payload, title: "Gate opens at 2 PM" }, position: 1 }, { ifMatch: v.version });
    expect(revised.status, JSON.stringify(revised.body)).toBe(200);
    expect(data(revised).revision).toBe(2);
    const now = await cms2.post(`/content/${a.id}/publish`, { revision: 2, publishAt: iso() }, { ifMatch: body(revised).version });
    expect(body(now).status).toBe("live");
    expect(await publicTitles("announcements")).toContain("Gate opens at 2 PM");
    expect((await cms2.post(`/content/${a.id}/archive`, { reason: "" }, { ifMatch: body(now).version })).status).toBe(422);
    const archived = await cms2.post(`/content/${a.id}/archive`, { reason: "Superseded by the program" }, { ifMatch: body(now).version });
    expect(archived.status).toBe(200);
    expect(await publicTitles("announcements")).toHaveLength(0);
    const history = data(await cms2.get(`/content/${a.id}`)).revisions as Array<{ revision: number; state: string }>;
    expect(history.map((h) => h.revision)).toEqual([2, 1]);
    expect(history.every((h) => h.state === "retired")).toBe(true);
    const audit = await env.pg.query<{ action: string }>("select action from spct_private.audit_log where target_id = $1 order by created_at", [a.id]);
    expect(audit.rows.map((r) => r.action)).toEqual(["content.drafted", "content.scheduled", "content.drafted", "content.published", "content.archived"]);
  });

  it("sanitizes rich text on the server and previews one revision without publishing it", async () => {
    const cms = await env.staff("content_manager");
    const bad = async (text: string) => {
      const r = await cms.post("/content", { section: "faqs", payload: { title: "Q", body: text, group: "Event" }, position: 1 });
      expect(r.status, text).toBe(422);
      return body(r).fields["payload.body"] as string;
    };
    expect(await bad("[click](javascript:alert(1))")).toContain("isn’t an allowed link");
    expect(await bad("[site](http://example.org)")).toContain("isn’t an allowed link");
    expect(await bad("[elsewhere](//evil.example)")).toContain("isn’t an allowed link");
    expect(await bad("x".repeat(601))).toContain("Keep it under 600");

    const messy = "# Where?\r\n* Gate\u0007 1\n*  Gate 2\n\n1. Park\n3. Walk in\n\n> Bring\n> your pass\n\nA **bold** <script>x</script> [map](https://maps.example.org/spct) and **stray";
    const q = await draft(cms, "faqs", { title: "How do I get in?", body: messy, group: "Event" });
    const stored = data(await cms.get(`/content/${q.id}`)).revisions[0].payload.body as string;
    // Canonical: one heading form, "-" bullets, renumbered steps, one note, no control characters, no stray "**".
    expect(stored).toBe(
      "## Where?\n\n- Gate 1\n- Gate 2\n\n1. Park\n2. Walk in\n\n> Bring your pass\n\nA **bold** <script>x</script> [map](https://maps.example.org/spct) and stray",
    );

    const pub = await cms.post(`/content/${q.id}/publish`, { revision: 1, publishAt: iso() }, { ifMatch: q.version });
    expect(pub.status).toBe(200);
    const revised = await cms.patch(`/content/${q.id}`, { section: "faqs", payload: { title: "How do I get in? (updated)", body: "Use gate 2.", group: "Event" }, position: 1 }, { ifMatch: body(pub).version });
    // The preview has the draft in place; the public site still has the published revision.
    const preview = data(await cms.get(`/content/${q.id}/preview?revision=2`));
    expect(preview.sections.faqs.map((e: { title: string }) => e.title)).toEqual(["How do I get in? (updated)"]);
    expect(preview.previewOf).toEqual({ id: q.id, revision: 2 });
    expect(await publicTitles("faqs")).toEqual(["How do I get in?"]);
    expect((await cms.get(`/content/${q.id}/preview?revision=9`)).status).toBe(404);

    // One homepage, never archived; stale and missing versions refused; content is for the content team only.
    const home = await draft(cms, "homepage", { title: "Homecoming", body: "", line1: "One", line2: "Two", tag: "Balik.", cta: "Register", hidden: ["gallery"] });
    expect((await cms.post("/content", { section: "homepage", payload: { title: "Again", line1: "a", line2: "b", tag: "c", cta: "d" }, position: 1 })).status).toBe(409);
    expect((await cms.post(`/content/${home.id}/archive`, { reason: "no" }, { ifMatch: home.version })).status).toBe(409);
    expect((await cms.patch(`/content/${q.id}`, { section: "faqs", payload: { title: "x", body: "y", group: "Event" }, position: 1 })).status).toBe(428);
    expect((await cms.patch(`/content/${q.id}`, { section: "faqs", payload: { title: "x", body: "y", group: "Event" }, position: 1 }, { ifMatch: 1 })).status).toBe(412);
    expect(body(revised).version).toBeGreaterThan(1);
    const cashier = await env.staff("cashier");
    expect((await cashier.get("/content")).status).toBe(403);
    expect((await cashier.post("/content", { section: "faqs", payload: { title: "x", body: "y", group: "E" }, position: 1 })).status).toBe(403);
  });

  it("reorders entries without new revisions and keeps pinned announcements first", async () => {
    const cms = await env.staff("content_manager");
    const one = await draft(cms, "program", { title: "Opening", body: "", time: "17:00", place: "Gym" }, 1);
    const two = await draft(cms, "program", { title: "Dinner", body: "", time: "18:00", place: "Gym" }, 2);
    for (const e of [one, two]) await cms.post(`/content/${e.id}/publish`, { revision: 1, publishAt: iso() }, { ifMatch: e.version });
    const current = (await cms.get(`/content/${two.id}`)).body as { version: number; data: { revisions: Array<{ payload: unknown }> } };
    const moved = await cms.patch(`/content/${two.id}`, { section: "program", payload: current.data.revisions[0].payload, position: 1 }, { ifMatch: current.version });
    expect(body(moved).status).toBe("moved");
    expect(data(moved).revision).toBe(1);
    expect(await publicTitles("program")).toEqual(["Dinner", "Opening"]);

    const old = await draft(cms, "announcements", { title: "Older pinned", body: "", pin: true });
    await cms.post(`/content/${old.id}/publish`, { revision: 1, publishAt: iso() }, { ifMatch: old.version });
    later(MIN);
    const fresh = await draft(cms, "announcements", { title: "Newer", body: "" });
    await cms.post(`/content/${fresh.id}/publish`, { revision: 1, publishAt: iso() }, { ifMatch: fresh.version });
    expect(await publicTitles("announcements")).toEqual(["Older pinned", "Newer"]);
  });
});

// ── Communications ───────────────────────────────────────────────────────────

interface Person {
  id: string;
  last: string;
  email: string;
}

/** One person registering themself with their own address (opted in to news unless told otherwise). */
async function person(o: { batch?: number; updates?: boolean; email?: string; classmates?: string[] } = {}): Promise<Person> {
  const last = unique();
  const email = o.email ?? `${letters()}@example.org`;
  const r = await env.browser().post(
    "/registrations",
    registration({
      attending: true,
      classmates: o.classmates?.length ? o.classmates.map((l) => ({ first: "Sam", last: l })) : undefined,
      contact: { name: { first: "Pat", last, city: "Davao City" }, batch: o.batch ?? 2002, email, phone: "09000000000" },
      updates: o.updates ?? true,
    }),
  );
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const { rows } = await env.pg.query<{ id: string }>("select id from spct_private.attendees where last_name = $1", [last]);
  return { id: rows[0].id, last, email };
}

async function campaign(by: Browser, over: Record<string, unknown> = {}) {
  const r = await by.post("/campaigns", {
    subject: "Hello {name}",
    body: "Hi {name} of Batch {batch}. Your reference is {reference}. See you at {venue} on {date}.",
    audience: { kind: "all", batch: 2002 },
    attachPass: false,
    template: "update",
    ...over,
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { id: string; version: number };
}

async function review(by: Browser, id: string) {
  const r = await by.get(`/campaigns/${id}/preview`);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return data(r) as { digest: string; eligible: number; excluded: number; recipients: Array<{ attendeeId: string; reason?: string; address?: string }>; sample?: { subject: string; text: string } };
}

const approve = (by: Browser, c: { id: string; version: number }, digest: string) =>
  by.post(`/campaigns/${c.id}/approve`, { previewDigest: digest }, { ifMatch: c.version });

async function deliveries(campaignId: string) {
  return (await env.pg.query<{ attendee_id: string; state: string; reason: string | null; provider_ref: string | null; id: string; contact_hash: string }>(
    "select id, attendee_id, state, reason, provider_ref, contact_hash from spct_private.deliveries where campaign_id = $1",
    [campaignId],
  )).rows;
}

describe("communications", () => {
  it("reviews the audience with reasons and sends personalized copies, each with the person's own pass", async () => {
    const admin = await env.staff("event_administrator");
    const pat = await person();
    // A contact who stays home and registers two classmates without addresses: both fall back to the
    // contact's address, which is then shared, so a personal pass never goes there.
    const sam = unique();
    expect((await env.browser().post("/registrations", registration({ classmates: [{ first: "Sam", last: sam }, { first: "Jo", last: unique() }] }))).status).toBe(200);
    // The same name again in the same batch waits for review.
    expect((await env.browser().post("/registrations", registration({ classmates: [{ first: "Sam", last: sam }], contact: { ...registration().contact, email: "other@example.org" } }))).status).toBe(200);

    const c = await campaign(admin, { template: "qr", attachPass: true, subject: "Your pass, {name}" });
    const r = await review(admin, c.id);
    expect(r.eligible).toBe(1);
    const reasons = Object.fromEntries(r.recipients.map((x) => [x.attendeeId, x.reason ?? "eligible"]));
    expect(reasons[pat.id]).toBe("eligible");
    expect(Object.values(reasons).filter((x) => x === "Shared email")).toHaveLength(2);
    expect(Object.values(reasons)).toContain("Duplicate review");
    expect(r.sample).toMatchObject({ subject: `Your pass, Pat ${pat.last}` });
    expect(r.recipients.find((x) => x.attendeeId === pat.id)!.address).toBe(pat.email);

    const ok = await approve(admin, c, r.digest);
    expect(ok.status, JSON.stringify(ok.body)).toBe(200);
    expect(data(ok)).toMatchObject({ queued: 1, skipped: 3 });
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(0);
    await worker();
    const sent = env.mailer.sent.filter((m) => m.kind === "campaign");
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: pat.email, subject: `Your pass, Pat ${pat.last}` });
    expect(sent[0].text).toContain("Hi Pat");
    expect(sent[0].text).toContain("Batch 2002");
    expect(sent[0].text).toMatch(/SPCT-[0-9A-Z]{4}-[0-9A-Z]{4}/);
    // The attached pass is this person's current pass: it admits them.
    const gate = await env.staff("attendance_committee");
    const scan = await gate.post("/attendance", { stationId: MAIN_ENTRANCE, token: sent[0].pass!.token });
    expect(scan.status, JSON.stringify(scan.body)).toBe(200);
    expect((await env.pg.query("select 1 from spct_private.attendance where attendee_id = $1", [pat.id])).rows).toHaveLength(1);

    const log = body(await admin.get(`/deliveries?campaign=${c.id}`));
    expect(log.total).toBe(4);
    expect(log.items.find((d: { status: string }) => d.status === "sent")).toMatchObject({ address: pat.email, providerRef: sent[0].providerRef });
    const one = await worker();
    expect(one.jobs).toHaveLength(0);
    expect((await (await env.staff("content_manager")).get("/campaigns")).status).toBe(403);
  });

  it("refuses an approval when the audience changed, and skips a person whose address changed before dispatch", async () => {
    const admin = await env.staff("event_administrator");
    const pat = await person();
    const c = await campaign(admin, { sendAt: iso(HOUR) });
    const first = await review(admin, c.id);
    expect(first.eligible).toBe(1);
    // Someone registers between the review and the approval: never expand an approved audience silently.
    const kim = await person();
    const stale = await approve(admin, c, first.digest);
    expect(stale.status).toBe(409);
    expect(body(stale).code).toBe("audience_changed");
    const second = await review(admin, c.id);
    expect(second.eligible).toBe(2);
    expect((await approve(admin, c, second.digest)).status).toBe(200);
    expect((await admin.patch(`/campaigns/${c.id}`, { subject: "x", body: "y", audience: { kind: "all" }, attachPass: false }, { ifMatch: 2 })).status).toBe(409);

    // Kim's address is corrected after approval and before the scheduled time.
    const newEmail = "kim.new@example.org";
    await env.pg.query("update spct_private.attendees set email_cipher = $2, email_key = $3, version = version + 1 where id = $1", [
      kim.id,
      await env.cfg.cipher.encrypt(newEmail, cipherContext(EVENT_ID, "attendees", kim.id, "email")),
      await hmac(env.cfg.lookupKey, `email:${newEmail}`),
    ]);
    expect((await worker()).jobs).toHaveLength(0); // not due yet
    later(HOUR);
    await worker();
    const sent = env.mailer.sent.filter((m) => m.kind === "campaign");
    expect(sent.map((m) => m.to)).toEqual([pat.email]);
    const rows = await deliveries(c.id);
    expect(rows.find((d) => d.attendee_id === kim.id)).toMatchObject({ state: "skipped", reason: "Contact changed" });
    expect(rows.find((d) => d.attendee_id === pat.id)).toMatchObject({ state: "sent" });
  });

  it("cancels a scheduled message before it goes out; a sent message can't be cancelled", async () => {
    const admin = await env.staff("event_administrator");
    await person();
    await person();
    const c = await campaign(admin, { sendAt: iso(30 * MIN) });
    const ok = await approve(admin, c, (await review(admin, c.id)).digest);
    expect(body(ok).status).toBe("scheduled");
    expect((await admin.post(`/campaigns/${c.id}/cancel`, { reason: "Wrong date in the text" })).status).toBe(428);
    const cancelled = await admin.post(`/campaigns/${c.id}/cancel`, { reason: "Wrong date in the text" }, { ifMatch: body(ok).version });
    expect(cancelled.status, JSON.stringify(cancelled.body)).toBe(200);
    expect(data(cancelled).stopped).toBe(2);
    later(HOUR);
    await worker();
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(0);
    expect((await deliveries(c.id)).every((d) => d.state === "cancelled")).toBe(true);
    // The first session has timed out over the hour; a new one reads the record.
    const again = await env.staff("event_administrator");
    const list = body(await again.get("/campaigns?status=cancelled"));
    expect(list.items[0]).toMatchObject({ id: c.id, status: "cancelled", cancelReason: "Wrong date in the text" });
    const got = await again.get(`/campaigns/${c.id}`);
    expect(got.status, JSON.stringify(got.body)).toBe(200);
    const one = data(got);
    expect(one).toMatchObject({ createdBy: "event_administrator", approvedBy: "event_administrator", cancelledBy: "event_administrator" });
    expect(one.cancelledAt).toBeDefined();
    expect((await again.get("/deliveries?status=lost")).status).toBe(422);
    // A personal pass never rides on a general message, whatever the browser sends.
    const withPass = await again.post("/campaigns", { subject: "News", body: "Hi {name}", audience: { kind: "all" }, attachPass: true, template: "update" });
    expect(withPass.status).toBe(422);
    expect(body(withPass).fields.attachPass).toBeDefined();

    const admin2 = await env.staff("event_administrator");
    const now = await campaign(admin2);
    const sentNow = await approve(admin2, now, (await review(admin2, now.id)).digest);
    await worker();
    const late = await admin2.post(`/campaigns/${now.id}/cancel`, { reason: "Too late" }, { ifMatch: body(sentNow).version });
    expect(late.status).toBe(409);
    expect(body(late).code).toBe("already_sent");
  });

  it("retries after a worker crash without sending a copy twice", async () => {
    const admin = await env.staff("event_administrator");
    await person();
    const c = await campaign(admin);
    expect((await approve(admin, c, (await review(admin, c.id)).digest)).status).toBe(200);

    // 1. A worker claims the job and dies before doing anything: the lease keeps others off, then lapses.
    const claimed = await claimJobs({ db: env.db, cfg: env.cfg, mailer: env.mailer, now: () => env.clock.now }, EVENT_SLUG);
    expect(claimed).toHaveLength(1);
    expect((await worker()).jobs).toHaveLength(0);
    later(LEASE_MS + 1000);
    expect((await worker()).jobs.map((j) => j.outcome)).toEqual(["sent"]);
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(1);

    // 2. The provider accepts a copy, but the worker dies before recording it: the next worker finds
    //    the copy by its id and records it instead of sending again.
    const p2 = await person();
    const admin2 = await env.staff("event_administrator");
    const c2 = await campaign(admin2, { audience: { kind: "individual", attendeeId: p2.id } });
    expect((await approve(admin2, c2, (await review(admin2, c2.id)).digest)).status).toBe(200);
    const dying: Mailer = {
      send: async (m: OutgoingMail) => {
        await env.mailer.send(m);
        return new Promise(() => {}); // never returns: the process is gone
      },
      find: env.mailer.find.bind(env.mailer),
    };
    void worker(dying);
    for (let i = 0; i < 200 && env.mailer.sent.filter((m) => m.kind === "campaign").length < 2; i++) await new Promise((r) => setTimeout(r, 10));
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(2);
    expect((await deliveries(c2.id))[0].state).toBe("sending");
    later(LEASE_MS + 1000);
    expect((await worker()).jobs.map((j) => j.outcome)).toEqual(["reconciled"]);
    expect(env.mailer.sent.filter((m) => m.kind === "campaign")).toHaveLength(2);
    expect((await deliveries(c2.id))[0]).toMatchObject({ state: "sent", provider_ref: env.mailer.sent.filter((m) => m.kind === "campaign")[1].providerRef });

    // 3. A provider that keeps failing: retried with growing delays, then marked failed, never sent twice.
    const p3 = await person();
    const admin3 = await env.staff("event_administrator");
    const c3 = await campaign(admin3, { audience: { kind: "individual", attendeeId: p3.id } });
    expect((await approve(admin3, c3, (await review(admin3, c3.id)).digest)).status).toBe(200);
    const down: Mailer = { send: () => Promise.reject(new Error("provider unavailable")), find: async () => undefined };
    for (let i = 0; i < 6; i++) {
      await worker(down);
      later(HOUR);
    }
    expect((await deliveries(c3.id))[0]).toMatchObject({ state: "failed" });
    const { rows: [job] } = await env.pg.query<{ attempts: number; completed_at: string | null; last_error: string }>(
      "select attempts, completed_at, last_error from spct_private.outbox where payload->>'deliveryId' = $1",
      [(await deliveries(c3.id))[0].id],
    );
    expect(job).toMatchObject({ attempts: 5, last_error: "provider unavailable" });
    expect(job.completed_at).not.toBeNull();
  });

  it("records each provider callback once and suppresses a bounced address", async () => {
    const admin = await env.staff("event_administrator");
    const pat = await person();
    const c = await campaign(admin);
    await approve(admin, c, (await review(admin, c.id)).digest);
    await worker();
    const [d] = await deliveries(c.id);
    const deps = { db: env.db, cfg: env.cfg, mailer: env.mailer, now: () => env.clock.now };
    const bounce = { event: "bounce", time: 1810000000, MessageID: 42, CustomID: `${EVENT_SLUG}:${d.id}`, email: pat.email, hard_bounce: true };
    expect(await recordProviderEvents(deps, [bounce])).toEqual({ recorded: 1, duplicates: 0, unknown: 0 });
    expect(await recordProviderEvents(deps, [bounce, { event: "bounce", CustomID: "nope" }])).toEqual({ recorded: 0, duplicates: 1, unknown: 1 });
    expect((await deliveries(c.id))[0].state).toBe("bounced");
    const receipts = await env.pg.query<Record<string, unknown>>("select * from spct_private.provider_events");
    expect(receipts.rows).toHaveLength(1);
    expect(JSON.stringify(receipts.rows)).not.toContain(pat.email);
    expect((await env.pg.query("select 1 from spct_private.mail_suppressions")).rows).toHaveLength(1);

    const again = await campaign(admin);
    const r = await review(admin, again.id);
    expect(r.recipients.find((x) => x.attendeeId === pat.id)!.reason).toBe("Address suppressed");
  });
});

// ── Reports ──────────────────────────────────────────────────────────────────

const P = (n: number) => `20000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const SHIRT = P(5);
const SHIRT_M = "20000000-0000-4000-8000-000000000203";

/** "a","b,c" → ["a", "b,c"] (the export always quotes). */
const cells = (line: string) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1].replace(/""/g, '"'));

/** Requests an export, lets the worker render it, runs `rendered` (if any), then downloads it. */
async function exportFile<T = undefined>(by: Browser, key: string, filters: Record<string, unknown> = {}, rendered?: () => Promise<T>) {
  const r = await by.post(`/exports/${key}`, filters);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const id = (r.body as { id: string }).id;
  await worker();
  const status = await by.get(`/exports/${id}`);
  expect(body(status).status, JSON.stringify(status.body)).toBe("ready");
  const seen = rendered ? await rendered() : undefined;
  return { id, seen, file: await by.get(`/exports/${id}/file`) };
}

/** The data rows of an export: after the blank line and the column header, before the total row. */
function csvRows(content: string) {
  const lines = content.split("\r\n").filter((l, i, all) => i < all.length - 1 || l);
  const header = lines.indexOf("") + 1;
  const rows = lines.slice(header + 1).map(cells);
  const total = rows.length && rows[rows.length - 1][0] === "Total" ? rows.pop() : undefined;
  return { meta: lines.slice(0, header - 1).map((l) => cells(l)[0]), columns: cells(lines[header]), rows, total };
}

/**
 * Two people either side of midnight in Manila (16:00Z): A registers, arrives, orders and pays on
 * 15 May (Manila); B does the same on 16 May, when A's payment is also reversed and a prize drawn.
 */
async function fixture() {
  await stockForRehearsal(env.pg);
  const order = async (attendeeId: string) => {
    const cashier = await env.staff("cashier", { name: `Cashier ${letters()}` });
    const r = await cashier.post("/orders", { attendeeId, items: [{ productId: SHIRT, quantity: 1, skuIds: [SHIRT_M] }], quotedTotal: 150000 });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    return { cashier, order: r.body as { id: string; version: number } };
  };
  at("2027-05-15T15:30:00Z"); // 23:30, 15 May in Manila
  const a = await person({ batch: 2002 });
  later(5 * MIN);
  const aOrder = await order(a.id);
  later(5 * MIN);
  await (await env.staff("attendance_committee")).post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: a.id });
  later(5 * MIN); // 23:45
  const aPaid = await aOrder.cashier.post(`/orders/${aOrder.order.id}/payments`, { method: "cash", amount: 150000 }, { ifMatch: aOrder.order.version });
  expect(aPaid.status, JSON.stringify(aPaid.body)).toBe(200);
  later(5 * MIN);
  expect((await aOrder.cashier.post("/cash-counts", { day: "2027-05-15", counted: 150000 })).status).toBe(200);

  at("2027-05-15T16:30:00Z"); // 00:30, 16 May in Manila
  const b = await person({ batch: 2005 });
  later(5 * MIN);
  const bOrder = await order(b.id);
  const bPaid = await bOrder.cashier.post(`/orders/${bOrder.order.id}/payments`, { method: "gcash", reference: "GC-0001", amount: 150000 }, { ifMatch: bOrder.order.version });
  expect(bPaid.status).toBe(200);
  later(5 * MIN);
  await (await env.staff("attendance_committee")).post("/attendance", { stationId: MAIN_ENTRANCE, attendeeId: b.id });
  later(5 * MIN); // 00:45
  const admin = await env.staff("event_administrator");
  const paymentA = data(aPaid).paymentId as string;
  const reversed = await admin.post(`/payments/${paymentA}/reverse`, { reason: "=SUM(A1) entered on the wrong order" }, { ifMatch: (aPaid.body as { version: number }).version });
  expect(reversed.status, JSON.stringify(reversed.body)).toBe(200);
  const raffle = await env.staff("raffle_committee");
  const prize = data(await raffle.post("/prizes", { name: "Weekend getaway", sponsor: "Petrean Builders", category: "Major prize", qty: 1 })) as { id: string };
  expect((await raffle.post("/draws", { prizeId: prize.id, count: 1 })).status).toBe(200);
  later(10 * MIN);
  return { a, b };
}

const report = async (by: Browser, key: string, query = "") => {
  const r = await by.get(`/reports/${key}?pageSize=100&summary=0${query}`);
  expect(r.status, `${key} ${JSON.stringify(r.body)}`).toBe(200);
  return body(r) as { items: Array<Record<string, unknown>>; total: number; report: { columns: Array<{ key: string; type: string }>; totals: Record<string, number> } };
};

describe("reports", () => {
  it("runs all 30 reports on a fixture across midnight in Manila, and every export matches its screen", async () => {
    const { a, b } = await fixture();
    const admin = await env.staff("super_administrator");
    const day15 = "&from=2027-05-15&through=2027-05-15";
    const day16 = "&from=2027-05-16&through=2027-05-16";

    // Registration and attendance by Manila day.
    expect((await report(admin, "master-list", day15)).items.map((r) => r.name)).toEqual([`Pat ${a.last}`]);
    expect((await report(admin, "master-list", day16)).items.map((r) => r.name)).toEqual([`Pat ${b.last}`]);
    expect((await report(admin, "registration-trend")).items.map((r) => [r.day, r.registered])).toEqual([["2027-05-15", 1], ["2027-05-16", 1]]);
    expect((await report(admin, "arrival-trend")).items.map((r) => [r.hour, r.checkIns])).toEqual([["2027-05-15 23:00", 1], ["2027-05-16 00:00", 1]]);
    const batches = await report(admin, "batch-participation");
    expect(batches.total).toBe(80);
    expect(batches.items.slice(0, 2).map((r) => r.batch).sort()).toEqual([2002, 2005]);
    expect((await report(admin, "batch-participation", "&batch=2005")).items).toEqual([expect.objectContaining({ batch: 2005, registered: 1, checkedIn: 1, attendance: 100 })]);

    // Collections: the register shows what stands, reversals have their day, daily totals are signed.
    expect((await report(admin, "payment-register", day15)).total).toBe(0);
    expect((await report(admin, "payment-register", day16)).items.map((r) => [r.method, r.amount])).toEqual([["GCash", 150000]]);
    expect((await report(admin, "reversals", day16)).items.map((r) => r.amount)).toEqual([150000]);
    expect((await report(admin, "reversals", day15)).total).toBe(0);
    const daily = await report(admin, "daily-totals");
    expect(daily.items.map((r) => [r.day, r.gross, r.reversals, r.net])).toEqual([["2027-05-15", 150000, 0, 150000], ["2027-05-16", 150000, 150000, 0]]);
    const { rows: [ledger] } = await env.pg.query<{ standing: string }>("select coalesce(sum(amount), 0) as standing from spct_private.payments where reversed_at is null");
    expect(daily.report.totals.net).toBe(Number(ledger.standing));
    expect((await report(admin, "payment-register")).report.totals.amount).toBe(Number(ledger.standing));
    expect((await report(admin, "cash-counts", day15)).items.map((r) => [r.day, r.counted, r.difference])).toEqual([["2027-05-15", 150000, 0]]);
    expect((await report(admin, "cash-counts", day16)).total).toBe(0);
    expect((await report(admin, "outstanding-orders")).total).toBe(1); // A's order is unpaid again
    expect((await report(admin, "awards", day16)).total).toBe(1);
    expect((await report(admin, "awards", day15)).total).toBe(0);

    // Every report: screen, export and totals agree.
    expect(REPORT_KEYS).toHaveLength(30);
    for (const key of REPORT_KEYS) {
      // The screen is read once the file is rendered: requesting an export is itself in the audit log.
      const { file, seen } = await exportFile(admin, key, {}, () => report(admin, key));
      const screen = seen!;
      expect(screen.report.columns.length, key).toBeGreaterThan(0);
      expect(screen.items.length, key).toBe(Math.min(screen.total, 100));
      expect(file.status, key).toBe(200);
      const csv = csvRows(data(file).content);
      expect(csv.rows.length, key).toBe(screen.total);
      expect(csv.columns.length, key).toBe(screen.report.columns.length);
      for (const [k, v] of Object.entries(screen.report.totals)) {
        const i = screen.report.columns.findIndex((c) => c.key === k);
        expect(csv.total?.[i], `${key} ${k}`).toBe((v / 100).toFixed(2));
      }
    }
  });

  it("labels a filtered export, escapes formulas, and checks access again before the file is handed out", async () => {
    await fixture();
    const admin = await env.staff("super_administrator", { name: "Ana Admin" });
    const screen = await report(admin, "payment-register", "&status=GCash");
    const { file } = await exportFile(admin, "payment-register", { status: "GCash" });
    const csv = csvRows(data(file).content);
    expect(csv.rows.length).toBe(screen.total);
    expect(csv.meta[0]).toBe("SPCT · 74th Grand Alumni Homecoming");
    expect(csv.meta[1]).toBe("Collections · Payment register");
    expect(csv.meta[2]).toContain("Payment date · Start to now (Asia/Manila)");
    expect(csv.meta[2]).toContain("Status GCash");
    expect(csv.meta[3]).toMatch(/^Generated by Ana Admin · \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} Asia\/Manila · 1 rows$/);
    expect(data(file).filename).toMatch(/^SPCT-Collections-Payment-register-\d{4}-\d{2}-\d{2}\.csv$/);
    const reversals = csvRows(data((await exportFile(admin, "reversals")).file).content);
    expect(reversals.rows[0]).toContain("'=SUM(A1) entered on the wrong order");

    // Someone else's export is not found; a removed role stops the download; an old file is gone.
    const auditor = await env.staff("auditor");
    const mine = await exportFile(auditor, "daily-totals");
    expect((await admin.get(`/exports/${mine.id}/file`)).status).toBe(404);
    const second = await auditor.post("/exports/cashiers", {});
    await worker();
    const { rows: [who] } = await env.pg.query<{ staff_id: string }>("select staff_id from spct_private.exports where id = $1", [mine.id]);
    await env.pg.query("delete from spct_private.assignments where staff_id = $1", [who.staff_id]);
    expect((await auditor.get(`/exports/${(second.body as { id: string }).id}/file`)).status).toBe(403);
    const downloads = await env.pg.query("select 1 from spct_private.audit_log where action = 'export.downloaded' and staff_id = $1", [who.staff_id]);
    expect(downloads.rows).toHaveLength(1); // only the one made before the role was removed

    // Removed before the worker gets to it: no file at all.
    const late = await env.staff("auditor");
    const queued = await late.post("/exports/daily-totals", {});
    const { rows: [lateWho] } = await env.pg.query<{ staff_id: string }>("select staff_id from spct_private.exports where id = $1", [(queued.body as { id: string }).id]);
    await env.pg.query("update spct_private.staff set status = 'disabled' where id = $1", [lateWho.staff_id]);
    await worker();
    const { rows: [refused] } = await env.pg.query<{ state: string; file_cipher: string | null }>("select state, file_cipher from spct_private.exports where id = $1", [(queued.body as { id: string }).id]);
    expect(refused).toEqual({ state: "refused", file_cipher: null });

    const fresh = await exportFile(admin, "awards");
    later(16 * MIN);
    const admin2 = await env.staff("super_administrator");
    expect((await env.pg.query("update spct_private.exports set staff_id = (select staff_id from spct_private.exports where id = $1) where id = $1", [fresh.id])).rows).toHaveLength(0);
    expect(body(await admin.get(`/exports/${fresh.id}`)).status).toBe("expired");
    expect((await admin.get(`/exports/${fresh.id}/file`)).status).toBe(410);
    expect((await worker()).exportsExpired).toBeGreaterThan(0);
    const { rows: [gone] } = await env.pg.query<{ state: string; file_cipher: string | null }>("select state, file_cipher from spct_private.exports where id = $1", [fresh.id]);
    expect(gone).toEqual({ state: "expired", file_cipher: null });
    expect((await admin2.get(`/exports/${fresh.id}`)).status).toBe(404);

    // Reports need `reports`; the administration reports also need `logs`; the cashier has neither.
    const cashier = await env.staff("cashier");
    expect((await cashier.get("/reports/master-list")).status).toBe(403);
    expect((await cashier.post("/exports/master-list", {})).status).toBe(403);
    expect((await admin.get("/reports/no-such-report")).status).toBe(404);
    expect((await admin.get("/reports/master-list?from=2027-05-16&through=2027-05-15")).status).toBe(422);
    expect((await admin.get("/reports/master-list?batch=1947")).status).toBe(422);
    expect(body(await admin.get("/audit?pageSize=10")).total).toBeGreaterThan(0);
  });

  it("keeps personal information out of every public count", async () => {
    const { a, b } = await fixture();
    const { rows } = await env.pg.query<{ reference: string }>("select g.reference from spct_private.registration_groups g");
    const secrets = [a.last, b.last, a.email, b.email, "09000000000", "+639000000000", ...rows.map((r) => r.reference)];
    for (const path of ["/public", "/public/batches", "/public/content", "/public/products"]) {
      const r = await env.browser().get(path);
      expect(r.status, path).toBe(200);
      const text = JSON.stringify(r.body);
      for (const s of secrets) expect(text, `${path} shows ${s}`).not.toContain(s);
    }
    const batches = body(await env.browser().get("/public/batches")).items as Array<{ batch: number; registered: number; present: number }>;
    expect(batches.find((x) => x.batch === 2002)).toEqual({ batch: 2002, registered: 1, present: 1 });
  });
});
