import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import { sha256, stableJson } from "../crypto.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, notFound } from "../errors.ts";
import { loadEvent, type EventRow } from "../event.ts";
import { once } from "../idempotency.ts";
import { paging } from "../paging.ts";
import { cipherContext, decryptField, displayName } from "../people.ts";
import { stripUnsafe } from "../richtext.ts";
import { can, requirePermission, requireStaff } from "../staff.ts";
import { boolean, Fields, integer, isUuid, object, reason, text, uuid } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { result, type Handler } from "./types.ts";

export const KINDS = ["invitation", "registration", "qr", "pickup", "payment", "raffle", "update"] as const;
export type Kind = (typeof KINDS)[number];
export const AUDIENCES = ["all", "awaiting", "checked_in", "unpaid", "ready", "winners", "individual"] as const;
export type AudienceKind = (typeof AUDIENCES)[number];
export const TOKENS = ["name", "reference", "batch", "event", "date", "time", "venue", "host"] as const;

/** Copies that concern one person only: never to an address someone else also uses. */
const SENSITIVE: Kind[] = ["qr", "pickup", "payment", "raffle"];
/** Promotional: only to groups that opted in to news. The rest are about the person's own registration. */
const NEEDS_OPT_IN: Kind[] = ["invitation", "update"];
/** Messages a personal QR pass may travel with: never a general or promotional one. */
const PASS_KINDS: Kind[] = ["registration", "qr", "pickup", "raffle"];
const DELIVERY_STATES = ["queued", "sending", "sent", "skipped", "failed", "cancelled", "bounced", "blocked", "spam", "unsubscribed"];

/** Staff-written mail text: NFC, no control or direction-override characters, Unix line breaks. */
const cleanBody = (raw: string) => stripUnsafe(raw.normalize("NFC")).replace(/\r\n?/g, "\n").trim();

export interface Audience {
  kind: AudienceKind;
  batch?: number;
  attendeeId?: string;
}

interface MailInput {
  subject: string;
  body: string;
  audience: Audience;
  attachPass: boolean;
  sendAt?: string;
  template?: Kind;
}

/** Only the known {tokens}; anything else in braces is a typo the recipient would see. */
function checkTokens(value: string | undefined, path: string, f: Fields) {
  for (const m of value?.matchAll(/\{([^{}]*)\}/g) ?? []) {
    if (!(TOKENS as readonly string[]).includes(m[1])) {
      f.add(path, `{${m[1]}} isn’t a token. Use ${TOKENS.map((t) => `{${t}}`).join(", ")}.`);
      return;
    }
  }
}

function readMail(body: unknown, event: EventRow): MailInput {
  const f = new Fields();
  const o = object(body, "", ["subject", "body", "audience", "attachPass", "sendAt", "template"], f);
  const subject = text(o.subject, "subject", f, { required: true, max: 150, label: "a subject" });
  checkTokens(subject, "subject", f);
  let message: string | undefined;
  if (typeof o.body !== "string" || !o.body.trim()) f.add("body", "Enter a message.");
  else {
    // Keeps the line breaks; plain text only, so nothing in it is ever markup.
    message = cleanBody(o.body);
    if (message.length > 4000) f.add("body", "Keep it under 4,000 characters.");
    checkTokens(message, "body", f);
  }
  const a = object(o.audience, "audience", ["kind", "batch", "attendeeId"], f);
  const kind = a.kind as AudienceKind;
  if (!AUDIENCES.includes(kind)) f.add("audience.kind", "Choose an audience.");
  const batch = integer(a.batch, "audience.batch", f, { min: event.min_batch, max: event.max_batch });
  const attendeeId = kind === "individual" ? uuid(a.attendeeId, "audience.attendeeId", f) : undefined;
  if (kind !== "individual" && a.attendeeId !== undefined) f.add("audience.attendeeId", "Only for one person.");
  const attachPass = boolean(o.attachPass, "attachPass", f) ?? false;
  let sendAt: string | undefined;
  if (o.sendAt !== undefined && o.sendAt !== null && o.sendAt !== "") {
    if (typeof o.sendAt !== "string" || !/(Z|[+-]\d{2}:\d{2})$/.test(o.sendAt) || Number.isNaN(Date.parse(o.sendAt))) {
      f.add("sendAt", "Send a date and time with its offset.");
    } else sendAt = new Date(o.sendAt).toISOString();
  }
  const template = o.template as Kind | undefined;
  if (template !== undefined && !KINDS.includes(template)) f.add("template", "Choose a template.");
  else if (attachPass && !(template && PASS_KINDS.includes(template))) {
    f.add("attachPass", "Attach a pass only to a registration, QR pass, pickup or raffle message.");
  }
  f.throwIfAny();
  return {
    subject: subject!,
    body: message!,
    audience: { kind, ...(batch !== undefined && kind !== "individual" ? { batch } : {}), ...(attendeeId ? { attendeeId } : {}) },
    attachPass,
    sendAt,
    template,
  };
}

interface CampaignRow {
  id: string;
  kind: Kind | null;
  template_id: string | null;
  subject: string;
  body: string;
  audience: Audience;
  attach_pass: boolean;
  state: "draft" | "approved" | "cancelled";
  send_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  created_at: string;
  version: number;
  staff_id: string | null;
  digest: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
}

async function campaignOr404(scope: Scope, id: string, lock = false): Promise<CampaignRow> {
  if (!isUuid(id)) throw notFound();
  const row = await one<CampaignRow>(
    scope.tx,
    `select id, kind, template_id, subject, body, audience, attach_pass, state, send_at, approved_by, approved_at, created_at, version,
            staff_id, digest, cancelled_at, cancel_reason
     from spct_private.campaigns where id = $1${lock ? " for update" : ""}`,
    [id],
  );
  if (!row) throw notFound();
  return row;
}

// ── Personalizing ─────────────────────────────────────────────────────────────

export interface Person {
  name: string;
  reference: string;
  batch: number;
}

/** The event's own words for {date} and {time}, in the event's time zone. */
export function eventTokens(event: EventRow): Record<string, string> {
  const start = new Date(event.starts_at);
  const date = new Intl.DateTimeFormat("en-PH", { timeZone: event.zone, weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(start);
  const time = event.settings.time_unconfirmed
    ? "time to be announced"
    : `${new Intl.DateTimeFormat("en-PH", { timeZone: event.zone, hour: "numeric", minute: "2-digit" }).format(start)} (Philippine time)`;
  return { event: event.title, venue: event.venue, host: event.host_label, date, time };
}

export const personalize = (text: string, tokens: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => tokens[key] ?? whole);

export const personTokens = (event: Record<string, string>, p: Person) => ({
  ...event,
  name: p.name,
  reference: p.reference,
  batch: String(p.batch),
});

// ── Audience ──────────────────────────────────────────────────────────────────

export interface Recipient {
  attendeeId: string;
  groupId: string;
  name: string;
  batch: number;
  reference: string;
  /** The keyed digest of the address used (the person's own, else their group contact's). */
  contactHash?: string;
  /** The address came from the group contact, not the person. */
  viaGroup: boolean;
  passId?: string;
  reason?: string;
}

interface AudienceRow {
  id: string; group_id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string;
  reference: string; a_key: string | null; g_key: string | null; opted_in: boolean; present: boolean;
  unpaid: boolean; pickup: boolean; award: boolean; pass_id: string | null;
}

/** Why a person can't get this message now, or undefined if they can. Shared by review and by the worker's recheck. */
function exclusion(
  r: AudienceRow,
  opts: { kind: Kind | null; attachPass: boolean; shared: boolean; suppressed: boolean },
): string | undefined {
  if (r.status === "review") return "Duplicate review";
  if (r.status !== "active") return "Registration cancelled";
  const key = r.a_key ?? r.g_key;
  if (!key) return "No email address";
  if (opts.suppressed) return "Address suppressed";
  if (opts.kind && NEEDS_OPT_IN.includes(opts.kind) && !r.opted_in) return "No consent to news";
  const sensitive = opts.attachPass || (opts.kind !== null && SENSITIVE.includes(opts.kind));
  if (sensitive && opts.shared) return "Shared email";
  if (opts.attachPass && !r.pass_id) return "No current pass";
  if (opts.kind === "pickup" && !r.pickup) return "No pickup pending";
  if (opts.kind === "payment" && !r.unpaid) return "No unpaid order";
  if (opts.kind === "raffle" && !r.award) return "No active award";
  return undefined;
}

const AUDIENCE_SQL = `
  select a.id, a.group_id, a.first_name, a.last_name, a.suffix, a.batch_year, a.status, g.reference,
         a.email_key as a_key, g.email_key as g_key, g.updates_opt_in as opted_in,
         exists(select 1 from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null) as present,
         exists(select 1 from spct_private.v_order_status s where s.attendee_id = a.id and s.payment = 'unpaid') as unpaid,
         exists(select 1 from spct_private.v_order_status s where s.attendee_id = a.id and s.pickup in ('ready','partial')) as pickup,
         exists(select 1 from spct_private.awards w where w.attendee_id = a.id and w.void_at is null and w.claimed_at is null) as award,
         (select p.id from spct_private.passes p where p.attendee_id = a.id and p.revoked_at is null) as pass_id
  from spct_private.attendees a
  join spct_private.registration_groups g on g.id = a.group_id`;

/** Effective address digests in use by more than one active person (their own, else their group's). */
async function sharedKeys(scope: Scope): Promise<Set<string>> {
  const rows = await scope.tx.query<{ key: string }>(
    `select coalesce(a.email_key, g.email_key) as key from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id
     where a.status = 'active' and coalesce(a.email_key, g.email_key) is not null
     group by 1 having count(*) > 1`,
  );
  return new Set(rows.map((r) => r.key));
}

async function suppressedKeys(scope: Scope): Promise<Set<string>> {
  return new Set((await scope.tx.query<{ contact_hash: string }>("select contact_hash from spct_private.mail_suppressions")).map((r) => r.contact_hash));
}

/**
 * Resolves who a campaign reaches now, in a fixed order, with an exclusion reason for everyone it
 * doesn't. One copy per address for general news; personal copies never go to a shared address.
 */
export async function resolveAudience(scope: Scope, c: { kind: Kind | null; audience: Audience; attach_pass: boolean }): Promise<Recipient[]> {
  const where: string[] = ["a.status in ('active','review')"];
  const params: unknown[] = [];
  const a = c.audience;
  if (a.kind === "individual") {
    params.push(a.attendeeId);
    where.push(`a.id = $${params.length}`);
  } else if (a.batch !== undefined) {
    params.push(a.batch);
    where.push(`a.batch_year = $${params.length}`);
  }
  const rows = await scope.tx.query<AudienceRow>(
    `${AUDIENCE_SQL} where ${where.join(" and ")} order by a.batch_year, a.last_name, a.first_name, a.id`,
    params,
  );
  const picked = rows.filter((r) => {
    switch (a.kind) {
      case "awaiting": return !r.present;
      case "checked_in": return r.present;
      case "unpaid": return r.unpaid;
      case "ready": return r.pickup;
      case "winners": return r.award;
      default: return true;
    }
  });
  const shared = await sharedKeys(scope);
  const suppressed = await suppressedKeys(scope);
  const used = new Set<string>();
  return picked.map((r) => {
    const key = r.a_key ?? r.g_key ?? undefined;
    let why = exclusion(r, { kind: c.kind, attachPass: c.attach_pass, shared: !!key && shared.has(key), suppressed: !!key && suppressed.has(key) });
    if (!why && key && used.has(key)) why = "Repeated email";
    if (!why && key) used.add(key);
    return {
      attendeeId: r.id,
      groupId: r.group_id,
      name: displayName(r),
      batch: r.batch_year,
      reference: r.reference,
      contactHash: key,
      viaGroup: !r.a_key && !!r.g_key,
      passId: c.attach_pass ? r.pass_id ?? undefined : undefined,
      reason: why,
    };
  });
}

/** The exact thing a reviewer approves: the message, the version, and every recipient with their address and pass. */
export async function audienceDigest(c: CampaignRow, recipients: Recipient[]): Promise<string> {
  return sha256(
    stableJson({
      id: c.id,
      version: c.version,
      subject: c.subject,
      body: c.body,
      kind: c.kind,
      attachPass: c.attach_pass,
      recipients: recipients.map((r) => [r.attendeeId, r.contactHash ?? null, r.passId ?? null, r.reason ?? null]),
    }),
  );
}

async function addressOf(scope: Scope, ctx: Ctx, r: Recipient): Promise<string | undefined> {
  if (!r.viaGroup) {
    const row = await one<{ email_cipher: string | null }>(scope.tx, "select email_cipher from spct_private.attendees where id = $1", [r.attendeeId]);
    return decryptField(scope, ctx, "attendees", r.attendeeId, "email", row?.email_cipher ?? null);
  }
  const row = await one<{ email_cipher: string | null }>(scope.tx, "select email_cipher from spct_private.registration_groups where id = $1", [r.groupId]);
  return decryptField(scope, ctx, "registration_groups", r.groupId, "email", row?.email_cipher ?? null);
}

/** "a•••@example.org": enough to tell two addresses apart, for staff without contact access. */
export const maskAddress = (address: string) => {
  const [user, domain] = address.split("@");
  return `${user.slice(0, 1)}•••@${domain ?? ""}`;
};

// ── Handlers ─────────────────────────────────────────────────────────────────

/** GET /templates: the seven message templates. */
export const listTemplates: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const rows = await scope.tx.query<{ id: string; kind: Kind; subject: string; body: string; version: number }>(
    "select id, kind, subject, body, version from spct_private.mail_templates",
  );
  const items = rows.sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind));
  return { status: 200, body: { items, total: items.length, page: 1, pageSize: Math.max(items.length, 1) } };
};

/** PATCH /templates/{id}: future messages start from the new wording; drafts already made keep theirs. */
export const editTemplate: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const f = new Fields();
  const o = object(req.body, "", ["subject", "body"], f);
  const subject = text(o.subject, "subject", f, { required: true, max: 150, label: "a subject" });
  checkTokens(subject, "subject", f);
  const message = typeof o.body === "string" ? cleanBody(o.body) : "";
  if (!message) f.add("body", "Enter a message.");
  if (message.length > 4000) f.add("body", "Keep it under 4,000 characters.");
  checkTokens(message, "body", f);
  f.throwIfAny();
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    const t = await one<{ id: string; kind: string; version: number }>(
      scope.tx,
      "select id, kind, version from spct_private.mail_templates where id = $1 for update",
      [req.params.id],
    );
    if (!t) throw notFound();
    checkVersion(ctx, t.version);
    const [{ version }] = await scope.tx.query<{ version: number }>(
      "update spct_private.mail_templates set subject = $2, body = $3, version = version + 1 where id = $1 returning version",
      [t.id, subject, message],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "template.updated", targetType: "template", targetId: t.id, details: { kind: t.kind } });
    return { status: 200, body: result({ kind: t.kind }, { id: t.id, version }) };
  });
};

/** POST /campaigns: a draft. Nothing is resolved or sent until it is reviewed and approved. */
export const draftCampaign: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const event = await loadEvent(scope);
  const input = readMail(req.body, event);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const template = input.template
      ? await one<{ id: string }>(scope.tx, "select id from spct_private.mail_templates where kind = $1", [input.template])
      : undefined;
    const id = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.campaigns (event_id, id, template_id, kind, subject, body, audience, attach_pass, state, send_at, staff_id, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, 'draft', $9, $10, $11)`,
      [scope.eventId, id, template?.id ?? null, input.template ?? null, input.subject, input.body, JSON.stringify(input.audience), input.attachPass,
        input.sendAt ?? null, staff.staffId, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "campaign.drafted", targetType: "campaign", targetId: id, details: { kind: input.template, audience: input.audience } });
    return { status: 200, body: result({ subject: input.subject }, { id, version: 1, status: "draft" }) };
  });
};

/** PATCH /campaigns/{id}: drafts only; an approved message is cancelled, never edited. */
export const editCampaign: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const event = await loadEvent(scope);
  const input = readMail(req.body, event);
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const c = await campaignOr404(scope, req.params.id, true);
    checkVersion(ctx, c.version);
    if (c.state !== "draft") throw conflict(`campaign_${c.state}`, "Only a draft can change. Cancel this message and draft a new one.");
    const template = input.template
      ? await one<{ id: string }>(scope.tx, "select id from spct_private.mail_templates where kind = $1", [input.template])
      : undefined;
    const [{ version }] = await scope.tx.query<{ version: number }>(
      `update spct_private.campaigns set template_id = $2, kind = $3, subject = $4, body = $5, audience = $6, attach_pass = $7, send_at = $8,
              version = version + 1 where id = $1 returning version`,
      [c.id, template?.id ?? null, input.template ?? null, input.subject, input.body, JSON.stringify(input.audience), input.attachPass, input.sendAt ?? null],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "campaign.edited", targetType: "campaign", targetId: c.id });
    return { status: 200, body: result({ subject: input.subject }, { id: c.id, version, status: "draft" }) };
  });
};

type CampaignStatus = "draft" | "scheduled" | "sending" | "sent" | "cancelled";

function campaignStatus(c: { state: string; send_at: string | null }, pending: number, now: Date): CampaignStatus {
  if (c.state === "draft" || c.state === "cancelled") return c.state;
  if (pending === 0) return "sent";
  return c.send_at && Date.parse(c.send_at) > now.getTime() ? "scheduled" : "sending";
}

/** GET /campaigns: drafts, scheduled, sending, sent and cancelled messages with their delivery counts. */
export const listCampaigns: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const rows = await scope.tx.query<CampaignRow & { created_by: string | null; approver: string | null; counts: Record<string, number> | null }>(
    `select c.id, c.kind, c.subject, c.audience, c.attach_pass, c.state, c.send_at, c.approved_at, c.created_at, c.version, c.cancelled_at, c.cancel_reason,
            s.display_name as created_by, ap.display_name as approver,
            (select jsonb_object_agg(state, n) from (select d.state, count(*)::int as n from spct_private.deliveries d where d.campaign_id = c.id group by d.state) x) as counts
     from spct_private.campaigns c
     left join spct_private.staff s on s.id = c.staff_id
     left join spct_private.staff ap on ap.id = c.approved_by
     order by coalesce(c.send_at, c.created_at) desc, c.id`,
  );
  const now = ctx.now();
  const status = req.query.get("status");
  const search = req.query.get("q")?.trim().toLowerCase();
  const all = rows.map((c) => {
    const counts = c.counts ?? {};
    const pending = (counts.queued ?? 0) + (counts.sending ?? 0);
    return {
      id: c.id,
      version: c.version,
      kind: c.kind ?? undefined,
      subject: c.subject,
      audience: c.audience,
      attachPass: c.attach_pass,
      status: campaignStatus(c, pending, now),
      sendAt: c.send_at ? new Date(c.send_at).toISOString() : undefined,
      createdAt: new Date(c.created_at).toISOString(),
      createdBy: c.created_by ?? undefined,
      approvedAt: c.approved_at ? new Date(c.approved_at).toISOString() : undefined,
      approvedBy: c.approver ?? undefined,
      cancelledAt: c.cancelled_at ? new Date(c.cancelled_at).toISOString() : undefined,
      cancelReason: c.cancel_reason ?? undefined,
      counts,
    };
  });
  const filtered = all.filter((c) => (!status || c.status === status) && (!search || c.subject.toLowerCase().includes(search)));
  const { page, pageSize, offset } = paging(req.query);
  const totals = { draft: 0, scheduled: 0, sending: 0, sent: 0, cancelled: 0 } as Record<CampaignStatus, number>;
  for (const c of all) totals[c.status] += 1;
  return { status: 200, body: { items: filtered.slice(offset, offset + pageSize), total: filtered.length, page, pageSize, counts: totals } };
};

/** GET /campaigns/{id} (extension): one message, for editing a draft or reading a sent one. */
export const getCampaign: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const c = await campaignOr404(scope, req.params.id);
  const counts = Object.fromEntries(
    (await scope.tx.query<{ state: string; n: number }>("select state, count(*)::int as n from spct_private.deliveries where campaign_id = $1 group by state", [c.id]))
      .map((r) => [r.state, r.n]),
  );
  const pending = (counts.queued ?? 0) + (counts.sending ?? 0);
  const who = await one<{ created_at: string; cancelled_at: string | null; created_by: string | null; approver: string | null; canceller: string | null }>(
    scope.tx,
    `select c.created_at, c.cancelled_at, s.display_name as created_by, ap.display_name as approver, cx.display_name as canceller
     from spct_private.campaigns c
     left join spct_private.staff s on s.id = c.staff_id
     left join spct_private.staff ap on ap.id = c.approved_by
     left join spct_private.staff cx on cx.id = c.cancelled_by
     where c.id = $1`,
    [c.id],
  );
  const at = (v: string | null | undefined) => (v ? new Date(v).toISOString() : undefined);
  return {
    status: 200,
    body: result(
      {
        kind: c.kind ?? undefined,
        subject: c.subject,
        body: c.body,
        audience: c.audience,
        attachPass: c.attach_pass,
        sendAt: at(c.send_at),
        createdAt: at(who?.created_at),
        createdBy: who?.created_by ?? undefined,
        approvedAt: at(c.approved_at),
        approvedBy: who?.approver ?? undefined,
        cancelledAt: at(who?.cancelled_at),
        cancelledBy: who?.canceller ?? undefined,
        cancelReason: c.cancel_reason ?? undefined,
        counts,
      },
      { id: c.id, version: c.version, status: campaignStatus(c, pending, ctx.now()) },
    ),
  };
};

/**
 * GET /campaigns/{id}/preview: who a draft would reach right now, who it wouldn't and why, the
 * first recipient's personalized copy, and the digest that approving must quote back.
 */
export const previewRecipients: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const c = await campaignOr404(scope, req.params.id);
  if (c.state !== "draft") throw conflict(`campaign_${c.state}`, "Only a draft is reviewed. The delivery log shows what happened to this one.");
  const event = await loadEvent(scope);
  const recipients = await resolveAudience(scope, c);
  const digest = await audienceDigest(c, recipients);
  const showContact = can(staff, "contact");
  const first = recipients.find((r) => !r.reason);
  const tokens = eventTokens(event);
  let sample: { to: string; subject: string; text: string; pass: boolean } | undefined;
  if (first) {
    const address = (await addressOf(scope, ctx, first)) ?? "";
    const t = personTokens(tokens, first);
    sample = {
      to: showContact ? address : maskAddress(address),
      subject: personalize(c.subject, t),
      text: personalize(c.body, t),
      pass: c.attach_pass,
    };
  }
  const items = [];
  for (const r of recipients) {
    const address = r.contactHash ? await addressOf(scope, ctx, r) : undefined;
    items.push({
      attendeeId: r.attendeeId,
      name: r.name,
      batch: r.batch,
      address: address ? (showContact ? address : maskAddress(address)) : undefined,
      viaGroup: r.viaGroup,
      reason: r.reason,
    });
  }
  return {
    status: 200,
    body: result(
      {
        digest,
        eligible: recipients.filter((r) => !r.reason).length,
        excluded: recipients.filter((r) => r.reason).length,
        recipients: items,
        sample,
      },
      { id: c.id, version: c.version },
    ),
  };
};

/**
 * POST /campaigns/{id}/approve: approves exactly what was reviewed. The audience is resolved again
 * here; if anything differs from the digest the reviewer saw, nothing is queued (an approved
 * audience never grows silently). Each recipient's personalized copy is sealed now; the worker
 * checks the person again before sending.
 */
export const queueCampaign: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const f = new Fields();
  const o = object(req.body, "", ["previewDigest"], f);
  const digest = text(o.previewDigest, "previewDigest", f, { required: true, max: 100, label: "the review’s digest" });
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const c = await campaignOr404(scope, req.params.id, true);
    checkVersion(ctx, c.version);
    if (c.state !== "draft") throw conflict(`campaign_${c.state}`, "This message was already approved or cancelled.");
    const event = await loadEvent(scope);
    const recipients = await resolveAudience(scope, c);
    if ((await audienceDigest(c, recipients)) !== digest) {
      throw conflict("audience_changed", "The recipients or the message changed since your review. Review again before approving.");
    }
    const eligible = recipients.filter((r) => !r.reason);
    if (!eligible.length) throw conflict("no_recipients", "Nobody can receive this message. Check the audience.");
    const now = ctx.now();
    const sendAt = c.send_at && Date.parse(c.send_at) > now.getTime() ? new Date(c.send_at) : now;
    const tokens = eventTokens(event);
    for (const r of recipients) {
      const id = crypto.randomUUID();
      if (r.reason) {
        await scope.tx.query(
          `insert into spct_private.deliveries (event_id, id, campaign_id, attendee_id, contact_hash, snapshot_cipher, state, reason, created_at)
           values ($1, $2, $3, $4, $5, '', 'skipped', $6, $7)`,
          [scope.eventId, id, c.id, r.attendeeId, `skip:${r.attendeeId}`, r.reason, now.toISOString()],
        );
        continue;
      }
      const t = personTokens(tokens, r);
      const snapshot = {
        to: await addressOf(scope, ctx, r),
        subject: personalize(c.subject, t),
        text: personalize(c.body, t),
        passId: r.passId,
        holder: r.name,
      };
      await scope.tx.query(
        `insert into spct_private.deliveries (event_id, id, campaign_id, attendee_id, contact_hash, snapshot_cipher, state, created_at)
         values ($1, $2, $3, $4, $5, $6, 'queued', $7)`,
        [scope.eventId, id, c.id, r.attendeeId, r.contactHash, await ctx.cfg.cipher.encrypt(JSON.stringify(snapshot), cipherContext(scope.eventId, "deliveries", id, "snapshot")),
          now.toISOString()],
      );
      await scope.tx.query(
        `insert into spct_private.outbox (event_id, id, topic, dedupe_key, payload, available_at)
         values ($1, $2, 'mail.delivery', $3, $4, $5)`,
        [scope.eventId, crypto.randomUUID(), `delivery:${id}`, JSON.stringify({ deliveryId: id }), sendAt.toISOString()],
      );
    }
    const [{ version }] = await scope.tx.query<{ version: number }>(
      `update spct_private.campaigns set state = 'approved', approved_by = $2, approved_at = $3, send_at = $4, digest = $5, version = version + 1
       where id = $1 returning version`,
      [c.id, staff.staffId, now.toISOString(), sendAt.toISOString(), digest],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: "campaign.approved",
      targetType: "campaign",
      targetId: c.id,
      details: { recipients: eligible.length, excluded: recipients.length - eligible.length, sendAt: sendAt.toISOString() },
    });
    return {
      status: 200,
      body: result({ queued: eligible.length, skipped: recipients.length - eligible.length, sendAt: sendAt.toISOString() }, { id: c.id, version, status: sendAt > now ? "scheduled" : "sending" }),
    };
  });
};

/**
 * POST /campaigns/{id}/cancel: a draft is dropped; an approved message stops before any copy not
 * yet handed to the mail service. Copies already sent stay sent and on record.
 */
export const cancelCampaign: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const c = await campaignOr404(scope, req.params.id, true);
    checkVersion(ctx, c.version);
    if (c.state === "cancelled") throw conflict("campaign_cancelled", "This message is already cancelled.");
    const now = ctx.now().toISOString();
    let stopped = 0;
    if (c.state === "approved") {
      const queued = await scope.tx.query<{ id: string }>(
        "update spct_private.deliveries set state = 'cancelled', reason = $2, updated_at = $3 where campaign_id = $1 and state = 'queued' returning id",
        [c.id, "Message cancelled", now],
      );
      if (!queued.length) {
        const sending = await one(scope.tx, "select 1 from spct_private.deliveries where campaign_id = $1 and state = 'sending'", [c.id]);
        if (!sending) throw conflict("already_sent", "Every copy was already sent. Nothing is left to cancel.");
      }
      stopped = queued.length;
      for (const d of queued) {
        await scope.tx.query(
          "update spct_private.outbox set completed_at = $2, last_error = 'cancelled' where dedupe_key = $1 and completed_at is null",
          [`delivery:${d.id}`, now],
        );
      }
    }
    const [{ version }] = await scope.tx.query<{ version: number }>(
      `update spct_private.campaigns set state = 'cancelled', cancelled_at = $2, cancelled_by = $3, cancel_reason = $4, version = version + 1
       where id = $1 returning version`,
      [c.id, now, staff.staffId, why],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "campaign.cancelled", targetType: "campaign", targetId: c.id, details: { reason: why, stopped } });
    return { status: 200, body: result({ stopped }, { id: c.id, version, status: "cancelled" }) };
  });
};

/** GET /deliveries: the communications log, one row per person per message, newest first. */
export const listDeliveries: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "communication");
  const q = req.query;
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replaceAll("?", `$${params.length}`));
  };
  const campaign = q.get("campaign");
  if (campaign) {
    if (!isUuid(campaign)) throw new ApiError(422, "invalid", "Unknown message.", { campaign: "Unknown message." });
    add("d.campaign_id = ?", campaign);
  }
  const status = q.get("status");
  if (status) {
    if (!DELIVERY_STATES.includes(status)) throw new ApiError(422, "invalid", "Choose a delivery status.", { status: "Choose a delivery status." });
    add("d.state = ?", status);
  }
  const search = q.get("q")?.trim().toLowerCase();
  if (search) add("(lower(a.first_name || ' ' || a.last_name) like ? or lower(c.subject) like ?)", `%${search.replace(/[%_\\]/g, (m) => `\\${m}`)}%`);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const { page, pageSize, offset } = paging(q);
  const [{ total }] = await scope.tx.query<{ total: number }>(
    `select count(*)::int as total from spct_private.deliveries d
     join spct_private.campaigns c on c.id = d.campaign_id
     left join spct_private.attendees a on a.id = d.attendee_id ${filter}`,
    params,
  );
  const rows = await scope.tx.query<{
    id: string; campaign_id: string; subject: string; state: string; reason: string | null; attempts: number; provider_ref: string | null;
    sent_at: string | null; created_at: string; updated_at: string | null; snapshot_cipher: string;
    first_name: string | null; last_name: string | null; suffix: string | null; batch_year: number | null; approver: string | null;
  }>(
    `select d.id, d.campaign_id, c.subject, d.state, d.reason, d.attempts, d.provider_ref, d.sent_at, d.created_at, d.updated_at, d.snapshot_cipher,
            a.first_name, a.last_name, a.suffix, a.batch_year, s.display_name as approver
     from spct_private.deliveries d
     join spct_private.campaigns c on c.id = d.campaign_id
     left join spct_private.attendees a on a.id = d.attendee_id
     left join spct_private.staff s on s.id = c.approved_by
     ${filter}
     order by d.created_at desc, d.id desc limit ${pageSize} offset ${offset}`,
    params,
  );
  const showContact = can(staff, "contact");
  const items = [];
  for (const r of rows) {
    let address: string | undefined;
    let subject = r.subject;
    if (r.snapshot_cipher) {
      const snap = JSON.parse(await ctx.cfg.cipher.decrypt(r.snapshot_cipher, cipherContext(scope.eventId, "deliveries", r.id, "snapshot"))) as { to?: string; subject: string };
      address = snap.to;
      subject = snap.subject;
    }
    items.push({
      id: r.id,
      campaignId: r.campaign_id,
      subject,
      recipient: r.first_name ? displayName({ first_name: r.first_name, last_name: r.last_name ?? "", suffix: r.suffix }) : undefined,
      batch: r.batch_year ?? undefined,
      address: address ? (showContact ? address : maskAddress(address)) : undefined,
      status: r.state,
      reason: r.reason ?? undefined,
      attempts: r.attempts,
      providerRef: r.provider_ref ?? undefined,
      sentAt: r.sent_at ? new Date(r.sent_at).toISOString() : undefined,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : undefined,
      approvedBy: r.approver ?? undefined,
    });
  }
  return { status: 200, body: { items, total, page, pageSize } };
};

// ── The worker's recheck ─────────────────────────────────────────────────────

/** Why this sealed copy must not go out now (the person changed since approval), or undefined. */
export async function recheckDelivery(
  scope: Scope,
  d: { attendee_id: string; contact_hash: string },
  c: { kind: Kind | null; attach_pass: boolean },
  passId: string | undefined,
): Promise<string | undefined> {
  const r = await one<AudienceRow>(scope.tx, `${AUDIENCE_SQL} where a.id = $1`, [d.attendee_id]);
  if (!r) return "Registration removed";
  const key = r.a_key ?? r.g_key;
  if (key !== d.contact_hash) return "Contact changed";
  if (passId && r.pass_id !== passId) return "Pass reissued";
  const shared = (await sharedKeys(scope)).has(key);
  const suppressed = (await suppressedKeys(scope)).has(key);
  return exclusion(r, { kind: c.kind, attachPass: c.attach_pass, shared, suppressed });
}
