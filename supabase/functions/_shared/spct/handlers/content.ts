import { audit } from "../audit.ts";
import { stableJson } from "../crypto.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, notFound } from "../errors.ts";
import { once } from "../idempotency.ts";
import { paging } from "../paging.ts";
import { plainText, safeHref, sanitizeRichText } from "../richtext.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { boolean, Fields, integer, isUuid, object, reason, text } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { result, type Handler } from "./types.ts";

export const SECTIONS = [
  "homepage", "announcements", "program", "sponsors", "merchandise", "faqs", "gallery", "committee", "contact", "sharing",
] as const;
export type Section = (typeof SECTIONS)[number];
/** One entry each: they are edited, never added or archived. */
const SINGLETONS: Section[] = ["homepage", "sharing"];
/** Homepage parts staff may hide (v29's "Visible homepage sections"). */
export const HOMEPAGE_PARTS = ["time", "batches", "program", "merch-feature", "updates", "sponsors", "faq", "gallery", "committee", "contact", "invitation"];
const TIERS = ["Major", "Supporting", "Community"];
const BODY_MAX = 600;

export type Payload = Record<string, unknown>;

/** Validates one section's fields and returns them normalized; body text is sanitized here, on the server. */
async function readPayload(scope: Scope, section: Section, value: unknown, f: Fields): Promise<Payload> {
  const extras: Record<Section, string[]> = {
    homepage: ["line1", "line2", "tag", "cta", "hidden"],
    announcements: ["group", "pin"],
    program: ["time", "place"],
    sponsors: ["group", "url"],
    merchandise: ["productId"],
    faqs: ["group"],
    gallery: ["group", "url"],
    committee: ["group"],
    contact: ["email", "phone", "url"],
    sharing: [],
  };
  const o = object(value, "payload", ["title", "body", ...extras[section]], f);
  const out: Payload = {};
  out.title = text(o.title, "payload.title", f, { required: true, max: 120, label: "a title" });
  if (section === "sharing") {
    // Search engines and social cards take plain text only.
    out.body = text(o.body, "payload.body", f, { required: true, max: 300, label: "a description" });
  } else if (o.body !== undefined && o.body !== null && o.body !== "") {
    if (typeof o.body !== "string") f.add("payload.body", "Send text.");
    else {
      const clean = sanitizeRichText(o.body, BODY_MAX);
      if (clean.problem) f.add("payload.body", clean.problem);
      out.body = clean.text;
    }
  } else out.body = "";
  if (section === "faqs" && !out.body) f.add("payload.body", "Enter the answer.");

  const https = (key: string, label: string) => {
    const v = text(o[key], `payload.${key}`, f, { max: 400, label });
    if (v !== undefined && !/^https:\/\/[^\s/]+\.[^\s]+$/i.test(v)) f.add(`payload.${key}`, "Use a complete https:// address.");
    if (v !== undefined) out[key] = v;
  };
  switch (section) {
    case "homepage": {
      out.line1 = text(o.line1, "payload.line1", f, { required: true, max: 80, label: "the slogan’s first line" });
      out.line2 = text(o.line2, "payload.line2", f, { required: true, max: 80, label: "the slogan’s second line" });
      out.tag = text(o.tag, "payload.tag", f, { required: true, max: 120, label: "the greeting" });
      out.cta = text(o.cta, "payload.cta", f, { required: true, max: 40, label: "the button’s words" });
      const hidden = o.hidden ?? [];
      if (!Array.isArray(hidden) || hidden.some((h) => typeof h !== "string" || !HOMEPAGE_PARTS.includes(h))) {
        f.add("payload.hidden", "Choose homepage sections from the list.");
      } else out.hidden = [...new Set(hidden as string[])].sort();
      break;
    }
    case "announcements":
      out.group = text(o.group, "payload.group", f, { max: 40 }) ?? "General";
      out.pin = o.pin === undefined ? false : boolean(o.pin, "payload.pin", f);
      break;
    case "program": {
      const time = text(o.time, "payload.time", f, { required: true, max: 5, label: "a start time" });
      if (time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) f.add("payload.time", "Use a time like 15:00.");
      out.time = time;
      out.place = text(o.place, "payload.place", f, { max: 120 }) ?? "";
      break;
    }
    case "sponsors":
      out.group = text(o.group, "payload.group", f, { required: true, max: 20, label: "a tier" });
      if (out.group !== undefined && !TIERS.includes(out.group as string)) f.add("payload.group", "Choose Major, Supporting or Community.");
      https("url", "a website");
      break;
    case "merchandise": {
      const id = o.productId;
      if (!isUuid(id)) f.add("payload.productId", "Choose a listed product.");
      else {
        const product = await one(scope.tx, "select 1 from spct_private.products where id = $1 and listed", [id]);
        if (!product) f.add("payload.productId", "Choose a listed product.");
        out.productId = id.toLowerCase();
      }
      break;
    }
    case "faqs":
      out.group = text(o.group, "payload.group", f, { required: true, max: 40, label: "a topic" });
      break;
    case "gallery":
      out.group = text(o.group, "payload.group", f, { max: 40 }) ?? "";
      https("url", "a video link");
      if (!out.url) f.add("payload.url", "Enter a video link (photo uploads come later).");
      break;
    case "committee":
      out.group = text(o.group, "payload.group", f, { required: true, max: 60, label: "a committee or position" });
      break;
    case "contact": {
      const email = text(o.email, "payload.email", f, { max: 254 });
      if (email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) f.add("payload.email", "Enter a valid email address.");
      if (email) out.email = email.toLowerCase();
      const phone = text(o.phone, "payload.phone", f, { max: 30 });
      if (phone !== undefined && !/^[+\d][\d\s()-]{5,}$/.test(phone)) f.add("payload.phone", "Enter a phone number.");
      if (phone) out.phone = phone;
      https("url", "a social page");
      break;
    }
    case "sharing":
      break;
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

interface ItemRow {
  id: string;
  section: Section;
  position: number;
  archived_at: string | null;
  version: number;
}

async function itemOr404(scope: Scope, id: string, lock = false): Promise<ItemRow> {
  if (!isUuid(id)) throw notFound();
  const row = await one<ItemRow>(
    scope.tx,
    `select id, section, position, archived_at, version from spct_private.content_items where id = $1${lock ? " for update" : ""}`,
    [id],
  );
  if (!row) throw notFound();
  return row;
}

/** Puts `id` at `position` in its section (1-based, clamped) and renumbers the rest without gaps. */
async function place(scope: Scope, section: string, id: string, position: number) {
  const ids = (await scope.tx.query<{ id: string }>(
    "select id from spct_private.content_items where section = $1 and id <> $2 order by position, created_at, id for update",
    [section, id],
  )).map((r) => r.id);
  ids.splice(Math.max(0, Math.min(position - 1, ids.length)), 0, id);
  for (const [i, other] of ids.entries()) {
    await scope.tx.query("update spct_private.content_items set position = $2 where id = $1 and position <> $2", [other, i + 1]);
  }
}

function readBody(body: unknown, f: Fields) {
  const o = object(body, "", ["section", "payload", "position"], f);
  const section = o.section as Section;
  if (!SECTIONS.includes(section)) f.add("section", "Choose a website section.");
  const position = integer(o.position, "position", f, { required: true, min: 1, max: 1000 });
  return { section, payload: o.payload, position: position ?? 1 };
}

/** POST /content: a new entry with its first revision, as a draft. */
export const addDraft: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const f = new Fields();
  const input = readBody(req.body, f);
  f.throwIfAny();
  const payload = await readPayload(scope, input.section, input.payload, f);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    if (SINGLETONS.includes(input.section)) {
      const existing = await one(scope.tx, "select 1 from spct_private.content_items where section = $1", [input.section]);
      if (existing) throw conflict("singleton_exists", "This section has one entry. Edit it instead.");
    }
    const id = crypto.randomUUID();
    await scope.tx.query(
      "insert into spct_private.content_items (event_id, id, section, position, created_at) values ($1, $2, $3, 1000000, $4)",
      [scope.eventId, id, input.section, ctx.now().toISOString()],
    );
    await place(scope, input.section, id, input.position);
    const versionId = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.content_versions (event_id, id, item_id, revision, payload, state, staff_id, created_at)
       values ($1, $2, $3, 1, $4, 'draft', $5, $6)`,
      [scope.eventId, versionId, id, JSON.stringify(payload), staff.staffId, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "content.drafted", targetType: "content", targetId: id, details: { section: input.section, revision: 1, title: payload.title } });
    return { status: 200, body: result({ revision: 1, section: input.section }, { id, version: 1, status: "draft" }) };
  });
};

/**
 * PATCH /content/{id}: a new draft revision. Earlier drafts and a pending schedule are superseded
 * (kept in history); what is live stays live until this draft is published. Sending the latest
 * revision's fields unchanged with another position only moves the entry. A draft brings an
 * archived entry back (nothing public until it is published).
 */
export const reviseDraft: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const f = new Fields();
  const input = readBody(req.body, f);
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const item = await itemOr404(scope, req.params.id, true);
    checkVersion(ctx, item.version);
    if (input.section !== item.section) throw new ApiError(422, "invalid", "An entry stays in its section.", { section: "An entry stays in its section." });
    const payload = await readPayload(scope, item.section, input.payload, f);
    f.throwIfAny();
    const latest = await one<{ revision: number; payload: Payload }>(
      scope.tx,
      "select revision, payload from spct_private.content_versions where item_id = $1 order by revision desc limit 1",
      [item.id],
    );
    const same = latest && stableJson(latest.payload) === stableJson(payload);
    if (input.position !== item.position) await place(scope, item.section, item.id, input.position);
    let revision = latest?.revision ?? 0;
    if (!same || item.archived_at) {
      revision += 1;
      await scope.tx.query(
        "update spct_private.content_versions set state = 'retired' where item_id = $1 and state in ('draft','scheduled')",
        [item.id],
      );
      await scope.tx.query(
        `insert into spct_private.content_versions (event_id, id, item_id, revision, payload, state, staff_id, created_at)
         values ($1, $2, $3, $4, $5, 'draft', $6, $7)`,
        [scope.eventId, crypto.randomUUID(), item.id, revision, JSON.stringify(payload), staff.staffId, ctx.now().toISOString()],
      );
    }
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.content_items set archived_at = null, version = version + 1 where id = $1 returning version",
      [item.id],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: same && !item.archived_at ? "content.moved" : item.archived_at ? "content.restored" : "content.drafted",
      targetType: "content",
      targetId: item.id,
      details: { section: item.section, revision, position: input.position, title: payload.title },
    });
    return { status: 200, body: result({ revision, section: item.section }, { id: item.id, version, status: same ? "moved" : "draft" }) };
  });
};

function instant(value: unknown, path: string, f: Fields, required: boolean): Date | undefined {
  if (value === undefined || value === null || value === "") {
    if (required) f.add(path, "Choose a date and time.");
    return undefined;
  }
  // An offset is required: a bare local time would silently mean the server's zone.
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value))) {
    f.add(path, "Send a date and time with its offset, like 2027-05-01T09:00:00+08:00.");
    return undefined;
  }
  return new Date(value);
}

/**
 * POST /content/{id}/publish: puts a draft revision live now, or schedules it. Going live retires
 * whatever was live; a schedule replaces any earlier schedule. The public site never shows an
 * entry before its time or after its expiry, whether or not the worker has caught up.
 */
export const publish: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const f = new Fields();
  const o = object(req.body, "", ["revision", "publishAt", "endAt"], f);
  const revision = integer(o.revision, "revision", f, { required: true, min: 1 });
  const publishAt = instant(o.publishAt, "publishAt", f, true);
  const endAt = instant(o.endAt, "endAt", f, false);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const item = await itemOr404(scope, req.params.id, true);
    checkVersion(ctx, item.version);
    if (item.archived_at) throw conflict("archived", "This entry is archived. Restore a version as a draft first.");
    const v = await one<{ id: string; state: string; payload: Payload }>(
      scope.tx,
      "select id, state, payload from spct_private.content_versions where item_id = $1 and revision = $2",
      [item.id, revision],
    );
    if (!v) throw notFound("That revision doesn’t exist.");
    if (v.state !== "draft") throw conflict("not_draft", "Only a draft can be published. Restore this version as a draft first.");
    const now = ctx.now();
    const live = publishAt!.getTime() <= now.getTime();
    const start = live ? now : publishAt!;
    if (endAt && (endAt.getTime() <= start.getTime())) {
      throw new ApiError(422, "invalid", "Expiry must be after publication and after now.", { endAt: "Choose a time after publication and after now." });
    }
    if (SINGLETONS.includes(item.section) && endAt) {
      throw new ApiError(422, "invalid", "This entry doesn’t expire.", { endAt: "This entry doesn’t expire." });
    }
    if (item.section === "merchandise") {
      const listed = await one(scope.tx, "select 1 from spct_private.products where id = $1 and listed", [v.payload.productId]);
      if (!listed) throw conflict("product_hidden", "That product isn’t listed any more. Choose another.");
    }
    if (live) {
      await scope.tx.query("update spct_private.content_versions set state = 'retired' where item_id = $1 and state in ('live','scheduled')", [item.id]);
    } else {
      await scope.tx.query("update spct_private.content_versions set state = 'retired' where item_id = $1 and state = 'scheduled'", [item.id]);
    }
    await scope.tx.query(
      "update spct_private.content_versions set state = $2, publish_at = $3, ends_at = $4 where id = $1",
      [v.id, live ? "live" : "scheduled", start.toISOString(), endAt?.toISOString() ?? null],
    );
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.content_items set version = version + 1 where id = $1 returning version",
      [item.id],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: live ? "content.published" : "content.scheduled",
      targetType: "content",
      targetId: item.id,
      details: { section: item.section, revision, publishAt: start.toISOString(), endAt: endAt?.toISOString(), title: v.payload.title },
    });
    return { status: 200, body: result({ revision, publishAt: start.toISOString(), endAt: endAt?.toISOString() }, { id: item.id, version, status: live ? "live" : "scheduled" }) };
  });
};

/** POST /content/{id}/archive: off the website at once, any schedule cancelled; every revision stays for restoring. */
export const archive: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const item = await itemOr404(scope, req.params.id, true);
    checkVersion(ctx, item.version);
    if (SINGLETONS.includes(item.section)) throw conflict("singleton", "This entry can’t be archived. Edit it instead.");
    if (item.archived_at) throw conflict("already_archived", "This entry is already archived.");
    await scope.tx.query("update spct_private.content_versions set state = 'retired' where item_id = $1 and state <> 'retired'", [item.id]);
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.content_items set archived_at = $2, version = version + 1 where id = $1 returning version",
      [item.id, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "content.archived", targetType: "content", targetId: item.id, details: { section: item.section, reason: why } });
    return { status: 200, body: result({ archived: true }, { id: item.id, version, status: "archived" }) };
  });
};

type EntryState = "published" | "scheduled" | "draft" | "archived" | "expired" | "none";

interface ListRow {
  id: string; section: Section; position: number; archived_at: string | null; version: number;
  title: string | null; revision: number | null; updated_at: string | null; updated_by: string | null;
  live_revision: number | null; live_from: string | null; live_until: string | null;
  sched_revision: number | null; sched_from: string | null; sched_until: string | null;
  draft_revision: number | null;
  ended_until: string | null;
}

/**
 * What the website shows for this entry now, from the clock rather than the stored states, so the list
 * agrees with the public site whether or not the worker has settled them yet.
 */
function entryState(r: ListRow, now: Date): EntryState {
  if (r.archived_at) return "archived";
  const t = now.getTime();
  const due = r.sched_revision != null && Date.parse(r.sched_from!) <= t;
  if (r.sched_revision != null && !due) return "scheduled";
  if (r.draft_revision) return "draft";
  // An expired revision is retired by the worker; with nothing live after it, the entry has expired.
  const until = due ? r.sched_until : r.live_revision ? r.live_until : r.ended_until;
  if (!due && !r.live_revision && !r.ended_until) return "none";
  return until && Date.parse(until) <= t ? "expired" : "published";
}

const iso = (v: string | null) => (v ? new Date(v).toISOString() : undefined);

/** GET /content: the entries of one section (or one status across sections), in website order, with counts for the cards. */
export const listContent: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const q = req.query;
  const rows = await scope.tx.query<ListRow>(
    `select i.id, i.section, i.position, i.archived_at, i.version,
            lv.payload->>'title' as title, lv.revision, lv.created_at as updated_at, s.display_name as updated_by,
            l.revision as live_revision, l.publish_at as live_from, l.ends_at as live_until,
            sc.revision as sched_revision, sc.publish_at as sched_from, sc.ends_at as sched_until,
            d.revision as draft_revision, e.ends_at as ended_until
     from spct_private.content_items i
     join lateral (select * from spct_private.content_versions v where v.item_id = i.id order by v.revision desc limit 1) lv on true
     join spct_private.staff s on s.id = lv.staff_id
     left join spct_private.content_versions l on l.item_id = i.id and l.state = 'live'
     left join lateral (select * from spct_private.content_versions v where v.item_id = i.id and v.state = 'scheduled' order by v.revision desc limit 1) sc on true
     left join lateral (select * from spct_private.content_versions v where v.item_id = i.id and v.state = 'draft' order by v.revision desc limit 1) d on true
     left join lateral (select * from spct_private.content_versions v where v.item_id = i.id and v.state = 'retired' and v.ends_at is not null
                        order by v.revision desc limit 1) e on true
     order by i.section, i.position, i.id`,
  );
  const now = ctx.now();
  const all = rows.map((r) => ({
    id: r.id,
    section: r.section,
    position: r.position,
    version: r.version,
    title: r.title ?? "",
    state: entryState(r, now),
    revision: r.revision,
    updatedAt: iso(r.updated_at),
    updatedBy: r.updated_by,
    live: r.live_revision ? { revision: r.live_revision, publishAt: iso(r.live_from), endAt: iso(r.live_until) } : undefined,
    scheduled: r.sched_revision ? { revision: r.sched_revision, publishAt: iso(r.sched_from), endAt: iso(r.sched_until) } : undefined,
    draftRevision: r.draft_revision ?? undefined,
  }));
  const counts = { published: 0, draft: 0, scheduled: 0, archived: 0, expired: 0 } as Record<string, number>;
  for (const e of all) if (e.state in counts) counts[e.state] += 1;
  const section = q.get("section");
  const status = q.get("status");
  const search = q.get("q")?.trim().toLowerCase();
  const filtered = all.filter(
    (e) =>
      (!section || e.section === section) &&
      (!status || e.state === status) &&
      (!search || e.title.toLowerCase().includes(search)),
  );
  const { page, pageSize, offset } = paging(q);
  return {
    status: 200,
    body: { items: filtered.slice(offset, offset + pageSize), total: filtered.length, page, pageSize, counts },
  };
};

/** GET /content/{id}: the entry with every revision, newest first, for the editor and version history. */
export const getContent: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const item = await itemOr404(scope, req.params.id);
  const versions = await scope.tx.query<{
    id: string; revision: number; payload: Payload; state: string; publish_at: string | null; ends_at: string | null; created_at: string; by: string;
  }>(
    `select v.id, v.revision, v.payload, v.state, v.publish_at, v.ends_at, v.created_at, s.display_name as by
     from spct_private.content_versions v join spct_private.staff s on s.id = v.staff_id
     where v.item_id = $1 order by v.revision desc`,
    [item.id],
  );
  return {
    status: 200,
    body: result(
      {
        section: item.section,
        position: item.position,
        archivedAt: iso(item.archived_at),
        revisions: versions.map((v) => ({
          revision: v.revision,
          state: v.state,
          payload: v.payload,
          publishAt: iso(v.publish_at),
          endAt: iso(v.ends_at),
          savedAt: iso(v.created_at),
          by: v.by,
        })),
      },
      { id: item.id, version: item.version },
    ),
  };
};

export interface PublicEntry extends Payload {
  id: string;
  section: Section;
  position: number;
  publishedAt: string;
  endAt?: string;
}

/**
 * What the public site shows now: for each entry, the revision that is live or scheduled and due,
 * and not expired; the newest such revision wins. Archived entries and expired revisions never
 * appear. `override` substitutes one entry's revision (the editor's preview).
 */
export async function publicContent(
  scope: Scope,
  now: Date,
  override?: { itemId: string; revision: number },
): Promise<PublicEntry[]> {
  const rows = await scope.tx.query<{ id: string; section: Section; position: number; payload: Payload; publish_at: string; ends_at: string | null }>(
    `select i.id, i.section, i.position, v.payload, v.publish_at, v.ends_at
     from spct_private.content_items i
     join lateral (
       select * from spct_private.content_versions v
       where v.item_id = i.id
         and ((v.state in ('live','scheduled') and v.publish_at <= $1 and (v.ends_at is null or v.ends_at > $1))
              or (i.id = $2 and v.revision = $3))
       order by (i.id = $2 and v.revision = $3) desc, v.publish_at desc
       limit 1
     ) v on true
     where i.archived_at is null or i.id = $2
     order by i.section, i.position, i.id`,
    [now.toISOString(), override?.itemId ?? null, override?.revision ?? null],
  );
  const products = new Map(
    (await scope.tx.query<{ id: string; name: string; price: string; code: string; category: string; description: string | null }>(
      "select id, name, price, code, category, description from spct_private.products where listed",
    )).map((p) => [p.id, p]),
  );
  const out: PublicEntry[] = [];
  for (const r of rows) {
    const entry: PublicEntry = {
      ...r.payload,
      id: r.id,
      section: r.section,
      position: r.position,
      publishedAt: iso(r.publish_at) ?? now.toISOString(),
      endAt: iso(r.ends_at),
    };
    if (r.section === "merchandise") {
      // A feature for a product that has since been hidden disappears with it.
      const p = products.get(r.payload.productId as string);
      if (!p) continue;
      entry.product = { id: p.id, name: p.name, code: p.code, category: p.category, price: Number(p.price), description: p.description ?? undefined };
    }
    out.push(entry);
  }
  // Announcements: pinned first, then the newest. Every other section keeps the staff's order.
  const news = out
    .filter((e) => e.section === "announcements")
    .sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  return [...out.filter((e) => e.section !== "announcements"), ...news];
}

const SUMMARY_LENGTH = 180;

/** Public entry → the published shape: no staff, no revision numbers; a short plain summary for cards. */
function publicShape(e: PublicEntry) {
  const summary = typeof e.body === "string" ? plainText(e.body) : "";
  return {
    ...e,
    summary: summary.length > SUMMARY_LENGTH ? `${summary.slice(0, SUMMARY_LENGTH - 1).trimEnd()}…` : summary,
  };
}

/** GET /public/content (extension): the published website content, grouped by section. */
export const publicSite: Handler = async (scope, ctx) => {
  const entries = await publicContent(scope, ctx.now());
  const sections = Object.fromEntries(SECTIONS.map((s) => [s, entries.filter((e) => e.section === s).map(publicShape)]));
  return { status: 200, body: result({ sections }) };
};

/**
 * GET /content/{id}/preview?revision=n (extension): the whole published site as it would look with
 * this revision in place. Desktop, mobile and social previews all draw from this one answer.
 */
export const previewContent: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "content");
  const item = await itemOr404(scope, req.params.id);
  const revision = Number.parseInt(req.query.get("revision") ?? "", 10);
  const exists = Number.isInteger(revision)
    ? await one(scope.tx, "select 1 from spct_private.content_versions where item_id = $1 and revision = $2", [item.id, revision])
    : undefined;
  if (!exists) throw notFound("That revision doesn’t exist.");
  const entries = await publicContent(scope, ctx.now(), { itemId: item.id, revision });
  const sections = Object.fromEntries(SECTIONS.map((s) => [s, entries.filter((e) => e.section === s).map(publicShape)]));
  return { status: 200, body: result({ sections, previewOf: { id: item.id, revision } }) };
};

/**
 * Worker: makes the stored state match the clock. A due schedule goes live (retiring what was
 * live) and an expired revision is retired. Idempotent; reads never depend on it having run.
 */
export async function settleContent(scope: Scope, now: Date): Promise<{ activated: number; expired: number }> {
  const due = await scope.tx.query<{ id: string; item_id: string }>(
    `select v.id, v.item_id from spct_private.content_versions v
     join spct_private.content_items i on i.id = v.item_id
     where v.state = 'scheduled' and v.publish_at <= $1 and i.archived_at is null
     order by v.publish_at for update of v`,
    [now.toISOString()],
  );
  for (const v of due) {
    await scope.tx.query("update spct_private.content_versions set state = 'retired' where item_id = $1 and state = 'live'", [v.item_id]);
    await scope.tx.query("update spct_private.content_versions set state = 'live' where id = $1", [v.id]);
  }
  const expired = await scope.tx.query<{ id: string }>(
    "update spct_private.content_versions set state = 'retired' where state = 'live' and ends_at is not null and ends_at <= $1 returning id",
    [now.toISOString()],
  );
  return { activated: due.length, expired: expired.length };
}

/** For tests: a site link is fine in a body; anything else is refused. */
export const isSafeLink = safeHref;
