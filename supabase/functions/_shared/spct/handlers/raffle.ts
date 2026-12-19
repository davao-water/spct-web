import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import { randomBytes } from "../crypto.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, notFound } from "../errors.ts";
import { isOpen, loadEvent, requireOpen, type EventRow } from "../event.ts";
import { once } from "../idempotency.ts";
import { paging, sorting } from "../paging.ts";
import { displayName } from "../people.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { boolean, Fields, integer, isUuid, object, text, uuid } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { result, type Handler } from "./types.ts";

// Workflows.md D: one draw at a time per event, uniform selection without replacement from a server
// random source, and the eligible pool and rules stored before anything is shown.

export const PRIZE_CATEGORIES = ["Door prize", "Major prize", "Grand prize"] as const;
export const SOURCES = ["online", "admin", "walk_in"] as const;
const MAX_WINNERS = 5;

/** The rules a draw ran under. Stored with the draw; later changes never rewrite it. */
export interface DrawRules {
  requireCheckin: boolean;
  repeatWinners: boolean;
  batch: number | null;
  source: string | null;
}

export const currentRules = (event: EventRow, filter: { batch?: number | null; source?: string | null }): DrawRules => ({
  // Missing switches stay closed, except this one: drawing among absent people is the riskier default.
  requireCheckin: event.settings.require_checkin !== false,
  repeatWinners: event.settings.repeat_winners === true,
  batch: filter.batch ?? null,
  source: filter.source ?? null,
});

/** Batch and registration-source filters, from a body or a query. */
function parseFilter(event: EventRow, raw: { batch?: unknown; source?: unknown }, f: Fields) {
  const batch = raw.batch === undefined || raw.batch === null || raw.batch === "" ? null : integer(raw.batch, "batch", f);
  if (typeof batch === "number" && (batch < event.min_batch || batch > event.max_batch)) f.add("batch", "Choose a batch of this event.");
  const source = raw.source === undefined || raw.source === null || raw.source === "" ? null : raw.source;
  if (source !== null && !SOURCES.includes(source as (typeof SOURCES)[number])) f.add("source", "Choose online, admin or walk_in.");
  return { batch: batch ?? null, source: source as string | null };
}

/**
 * Active attendees who may win under `rules`, in id order. Excluded: anyone not checked in (when
 * required), anyone in an unresolved duplicate pair, anyone already selected (unless repeat wins are
 * on) and the ids in `exclude`.
 */
export async function eligiblePool(scope: Scope, rules: DrawRules, exclude: string[] = []): Promise<string[]> {
  const rows = await scope.tx.query<{ id: string }>(
    `select a.id from spct_private.attendees a
     join spct_private.registration_groups g on g.id = a.group_id
     where a.status = 'active'
       and (not $1::boolean or exists (select 1 from spct_private.attendance h where h.attendee_id = a.id and h.void_at is null))
       and not exists (select 1 from spct_private.duplicate_reviews d where d.decision = 'pending' and (d.left_id = a.id or d.right_id = a.id))
       and ($2::boolean or not exists (select 1 from spct_private.awards w where w.attendee_id = a.id))
       and ($3::int is null or a.batch_year = $3)
       and ($4::text is null or g.source = $4)
       and a.id not in (select jsonb_array_elements_text($5::jsonb)::uuid)
     order by a.id`,
    [rules.requireCheckin, rules.repeatWinners, rules.batch, rules.source, JSON.stringify(exclude)],
  );
  return rows.map((r) => r.id);
}

/** A uniform index below n (rejection sampling, so no modulo bias). */
function randomIndex(n: number): number {
  const bound = 2 ** 32 - (2 ** 32 % n);
  for (;;) {
    const b = randomBytes(4);
    const word = ((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3];
    if (word < bound) return word % n;
  }
}

function pick(pool: string[], n: number): string[] {
  const left = [...pool];
  return Array.from({ length: n }, () => left.splice(randomIndex(left.length), 1)[0]);
}

/** The event's draw mutex: held to the end of the transaction, so draws and redraws run one at a time. */
async function drawLock(scope: Scope) {
  await scope.tx.query("select pg_advisory_xact_lock(hashtextextended('spct.draw:' || $1, 0))", [scope.eventId]);
}

/** Draw times only move forward, so the round order (RF-001, RF-002…) is the order they happened in. */
async function drawTime(scope: Scope, ctx: Ctx): Promise<string> {
  const row = await one<{ last: string | null }>(scope.tx, "select max(created_at) as last from spct_private.draws");
  const now = ctx.now().getTime();
  const last = row?.last ? new Date(row.last).getTime() : 0;
  return new Date(Math.max(now, last + 1)).toISOString();
}

interface PrizeRow {
  id: string;
  name: string;
  sponsor: string | null;
  category: string | null;
  qty: number;
  hidden: boolean;
  version: number;
  awarded: number;
}

const PRIZE_SELECT = `select p.id, p.name, p.sponsor, p.category, p.qty, p.hidden, p.version,
  (select count(*)::int from spct_private.awards w join spct_private.draws d on d.id = w.draw_id
   where d.prize_id = p.id and w.void_at is null) as awarded
  from spct_private.prizes p`;

const prizeView = (p: PrizeRow) => {
  const remaining = p.qty - p.awarded;
  return {
    id: p.id,
    name: p.name,
    sponsor: p.sponsor,
    category: p.category,
    qty: p.qty,
    awarded: p.awarded,
    remaining,
    hidden: p.hidden,
    status: p.hidden ? "paused" : remaining > 0 ? "available" : "exhausted",
    version: p.version,
  };
};

async function lockPrize(scope: Scope, id: string): Promise<PrizeRow> {
  const locked = await one<{ id: string }>(scope.tx, "select id from spct_private.prizes where id = $1 for update", [id]);
  if (!locked) throw notFound("That prize doesn’t exist.");
  return (await one<PrizeRow>(scope.tx, `${PRIZE_SELECT} where p.id = $1`, [id]))!;
}

type AwardStatus = "unclaimed" | "claimed" | "redrawn";
const awardStatus = (w: { void_at: unknown; claimed_at: unknown }): AwardStatus => (w.void_at ? "redrawn" : w.claimed_at ? "claimed" : "unclaimed");
/** Awards carry no version column; their state only moves one way, so the state is the version. */
const awardVersion = (w: { void_at: unknown; claimed_at: unknown }) => (w.void_at || w.claimed_at ? 2 : 1);
const iso = (v: string | null) => (v ? new Date(v).toISOString() : null);

interface AwardRow {
  id: string;
  draw_id: string;
  attendee_id: string;
  first_name: string;
  last_name: string;
  suffix: string | null;
  batch_year: number;
  claimed_at: string | null;
  claimed_by: string | null;
  void_at: string | null;
  void_by: string | null;
  reason: string | null;
  replaces: string | null;
  replaced_by: string | null;
  prize_id: string;
  prize_name: string;
  sponsor: string | null;
  drawn_at: string;
  round: number;
}

const AWARD_SELECT = `select w.id, w.draw_id, w.attendee_id, a.first_name, a.last_name, a.suffix, a.batch_year,
  w.claimed_at, cs.display_name as claimed_by, w.void_at, vs.display_name as void_by, w.reason, w.replaces,
  r.id as replaced_by, p.id as prize_id, p.name as prize_name, p.sponsor, d.created_at as drawn_at,
  (select count(*)::int from spct_private.draws x where x.created_at < d.created_at or (x.created_at = d.created_at and x.id <= d.id)) as round
  from spct_private.awards w
  join spct_private.draws d on d.id = w.draw_id
  join spct_private.prizes p on p.id = d.prize_id
  join spct_private.attendees a on a.id = w.attendee_id
  left join spct_private.staff cs on cs.id = w.claimed_by
  left join spct_private.staff vs on vs.id = w.void_by
  left join spct_private.awards r on r.replaces = w.id`;

const awardView = (w: AwardRow) => ({
  id: w.id,
  drawId: w.draw_id,
  round: w.round,
  attendeeId: w.attendee_id,
  name: displayName(w),
  batch: w.batch_year,
  prize: { id: w.prize_id, name: w.prize_name, sponsor: w.sponsor },
  drawnAt: iso(w.drawn_at),
  status: awardStatus(w),
  claimedAt: iso(w.claimed_at),
  claimedBy: w.claimed_by,
  redrawnAt: iso(w.void_at),
  redrawnBy: w.void_by,
  reason: w.reason,
  replaces: w.replaces,
  replacedBy: w.replaced_by,
  version: awardVersion(w),
});

interface DrawRow {
  id: string;
  rules: DrawRules & { count: number; replaces?: string; reason?: string };
  eligible: number;
  created_at: string;
  drawn_by: string;
  prize_id: string;
  prize_name: string;
  sponsor: string | null;
  category: string | null;
  round: number;
}

const DRAW_SELECT = `select d.id, d.rules, jsonb_array_length(d.pool)::int as eligible, d.created_at, s.display_name as drawn_by,
  p.id as prize_id, p.name as prize_name, p.sponsor, p.category,
  (select count(*)::int from spct_private.draws x where x.created_at < d.created_at or (x.created_at = d.created_at and x.id <= d.id)) as round
  from spct_private.draws d
  join spct_private.prizes p on p.id = d.prize_id
  join spct_private.staff s on s.id = d.staff_id`;

/** Draws with their winners. The pool stays in the database: only its size leaves it. */
export async function drawViews(scope: Scope, rows: DrawRow[]) {
  if (!rows.length) return [];
  const awards = await scope.tx.query<AwardRow>(
    `${AWARD_SELECT} where w.draw_id in (select jsonb_array_elements_text($1::jsonb)::uuid) order by a.last_name, a.first_name, w.id`,
    [JSON.stringify(rows.map((r) => r.id))],
  );
  return rows.map((d) => ({
    id: d.id,
    round: d.round,
    code: `RF-${String(d.round).padStart(3, "0")}`,
    prize: { id: d.prize_id, name: d.prize_name, sponsor: d.sponsor, category: d.category },
    rules: { requireCheckin: d.rules.requireCheckin, repeatWinners: d.rules.repeatWinners, batch: d.rules.batch, source: d.rules.source },
    count: d.rules.count,
    eligible: d.eligible,
    replaces: d.rules.replaces ?? null,
    reason: d.rules.reason ?? null,
    drawnAt: iso(d.created_at),
    drawnBy: d.drawn_by,
    winners: awards.filter((w) => w.draw_id === d.id).map(awardView),
  }));
}

export async function drawById(scope: Scope, id: string) {
  const row = await one<DrawRow>(scope.tx, `${DRAW_SELECT} where d.id = $1`, [id]);
  if (!row) throw notFound("That draw doesn’t exist.");
  return (await drawViews(scope, [row]))[0];
}

export async function latestDraw(scope: Scope) {
  const row = await one<DrawRow>(scope.tx, `${DRAW_SELECT} order by d.created_at desc, d.id desc limit 1`);
  return row ? (await drawViews(scope, [row]))[0] : null;
}

const actorOf = (staffId: string) => `staff:${staffId}`;

async function insertDraw(
  scope: Scope,
  ctx: Ctx,
  staffId: string,
  prizeId: string,
  rules: DrawRules & { count: number; replaces?: string; reason?: string },
  pool: string[],
  winners: string[],
  replaces?: string,
) {
  const id = crypto.randomUUID();
  await scope.tx.query(
    `insert into spct_private.draws (event_id, id, prize_id, rules, pool, staff_id, created_at) values ($1, $2, $3, $4, $5, $6, $7)`,
    [scope.eventId, id, prizeId, JSON.stringify(rules), JSON.stringify(pool), staffId, await drawTime(scope, ctx)],
  );
  for (const attendeeId of winners) {
    await scope.tx.query(
      `insert into spct_private.awards (event_id, id, draw_id, attendee_id, replaces) values ($1, $2, $3, $4, $5)`,
      [scope.eventId, crypto.randomUUID(), id, attendeeId, replaces ?? null],
    );
  }
  return id;
}

// ── Prizes ────────────────────────────────────────────────────────────────────────────

const PRIZE_SORTS: Record<string, string> = { name: "p.name", qty: "p.qty", category: "p.category", sponsor: "p.sponsor" };

export const listPrizes: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const q = req.query;
  const params: unknown[] = [];
  const where: string[] = [];
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    where.push(`(p.name ilike $${params.length} or p.sponsor ilike $${params.length} or p.category ilike $${params.length})`);
  }
  const status = q.get("status");
  const left = `(p.qty - (select count(*) from spct_private.awards w join spct_private.draws d on d.id = w.draw_id where d.prize_id = p.id and w.void_at is null))`;
  if (status === "paused") where.push("p.hidden");
  if (status === "available") where.push(`not p.hidden and ${left} > 0`);
  if (status === "exhausted") where.push(`not p.hidden and ${left} <= 0`);
  const { page, pageSize, offset } = paging(q);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const [{ total }] = await scope.tx.query<{ total: number }>(`select count(*)::int as total from spct_private.prizes p ${filter}`, params);
  const rows = await scope.tx.query<PrizeRow>(
    `${PRIZE_SELECT} ${filter} order by ${sorting(q, PRIZE_SORTS, "name", "p.id")} limit ${pageSize} offset ${offset}`,
    params,
  );
  return { status: 200, body: { items: rows.map(prizeView), total, page, pageSize } };
};

function parsePrize(body: unknown, creating: boolean) {
  const f = new Fields();
  const o = object(body, "", ["name", "sponsor", "category", "qty", "hidden"], f);
  const name = text(o.name, "name", f, { required: creating, max: 120, label: "the prize" });
  const sponsor = text(o.sponsor, "sponsor", f, { required: creating, max: 80, label: "the sponsor" });
  const category = o.category === undefined ? (creating ? "Door prize" : undefined) : text(o.category, "category", f, { max: 40 });
  if (category !== undefined && !PRIZE_CATEGORIES.includes(category as (typeof PRIZE_CATEGORIES)[number])) {
    f.add("category", "Choose Door prize, Major prize or Grand prize.");
  }
  const qty = integer(o.qty, "qty", f, { required: creating, min: 1, max: 1000 });
  const hidden = boolean(o.hidden, "hidden", f, false);
  if (!creating && !Object.keys(o).length) f.add("body", "Change at least one field.");
  f.throwIfAny();
  return { name, sponsor, category, qty, hidden };
}

export const createPrize: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const input = parsePrize(req.body, true);
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const id = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.prizes (event_id, id, name, sponsor, category, qty, hidden) values ($1, $2, $3, $4, $5, $6, $7)`,
      [scope.eventId, id, input.name, input.sponsor, input.category, input.qty, input.hidden ?? false],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "prize.created", targetType: "prize", targetId: id, details: { name: input.name, sponsor: input.sponsor, qty: input.qty } });
    const prize = prizeView((await one<PrizeRow>(scope.tx, `${PRIZE_SELECT} where p.id = $1`, [id]))!);
    return { status: 200, body: result(prize, { id, version: prize.version, status: prize.status }) };
  });
};

export const updatePrize: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const id = req.params.id;
  if (!isUuid(id)) throw notFound("That prize doesn’t exist.");
  const input = parsePrize(req.body, false);
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const before = await lockPrize(scope, id);
    checkVersion(ctx, before.version);
    if (input.qty !== undefined && input.qty < before.awarded) {
      throw conflict("below_awarded", `${before.awarded} of this prize ${before.awarded === 1 ? "is" : "are"} already awarded. Keep the quantity at that or more.`);
    }
    const row = await one<{ version: number }>(
      scope.tx,
      `update spct_private.prizes set name = coalesce($2, name), sponsor = coalesce($3, sponsor), category = coalesce($4, category),
         qty = coalesce($5, qty), hidden = coalesce($6, hidden), version = version + 1
       where id = $1 returning version`,
      [id, input.name ?? null, input.sponsor ?? null, input.category ?? null, input.qty ?? null, input.hidden ?? null],
    );
    const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
    const was = Object.fromEntries(Object.keys(changes).map((k) => [k, before[k as keyof PrizeRow]]));
    await audit(scope, ctx, { staffId: staff.staffId, action: "prize.updated", targetType: "prize", targetId: id, details: { before: was, after: changes } });
    const prize = prizeView((await one<PrizeRow>(scope.tx, `${PRIZE_SELECT} where p.id = $1`, [id]))!);
    return { status: 200, body: result(prize, { id, version: row!.version, status: prize.status }) };
  });
};

// ── Draws ─────────────────────────────────────────────────────────────────────────────

export const runDraw: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const event = await loadEvent(scope);
  const f = new Fields();
  const o = object(req.body, "", ["prizeId", "count", "batch", "source"], f);
  const prizeId = uuid(o.prizeId, "prizeId", f);
  const count = integer(o.count, "count", f, { required: true, min: 1, max: MAX_WINNERS });
  const filter = parseFilter(event, o, f);
  f.throwIfAny();
  requireOpen(event, "draw", ctx.now());

  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    await drawLock(scope);
    const prize = await lockPrize(scope, prizeId!);
    if (prize.hidden) throw conflict("prize_paused", "This prize is paused. Resume it before drawing.");
    const remaining = prize.qty - prize.awarded;
    if (remaining <= 0) throw conflict("prize_exhausted", "Every unit of this prize is already awarded.");
    if (count! > remaining) throw conflict("prize_exhausted", `Only ${remaining} of this prize ${remaining === 1 ? "is" : "are"} left.`);
    const rules = currentRules(event, filter);
    const pool = await eligiblePool(scope, rules);
    if (pool.length < count!) {
      throw conflict("not_enough_eligible", pool.length ? `Only ${pool.length} eligible ${pool.length === 1 ? "person" : "people"} left for this draw.` : "Nobody is eligible for this draw.");
    }
    const winners = pick(pool, count!);
    const id = await insertDraw(scope, ctx, staff.staffId, prize.id, { ...rules, count: count! }, pool, winners);
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: "raffle.drawn",
      targetType: "draw",
      targetId: id,
      details: { prizeId: prize.id, count, eligible: pool.length, winners, rules },
    });
    const draw = await drawById(scope, id);
    return { status: 200, body: result(draw, { id, status: "drawn" }) };
  });
};

const DRAW_SORTS: Record<string, string> = { drawn: "d.created_at", prize: "p.name" };

export const listDraws: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const q = req.query;
  const params: unknown[] = [];
  const where: string[] = [];
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    const n = params.length;
    where.push(`(p.name ilike $${n} or p.sponsor ilike $${n} or exists (select 1 from spct_private.awards w join spct_private.attendees a on a.id = w.attendee_id
      where w.draw_id = d.id and (a.first_name || ' ' || a.last_name) ilike $${n}))`);
  }
  const prizeId = q.get("prizeId");
  if (isUuid(prizeId)) {
    params.push(prizeId);
    where.push(`d.prize_id = $${params.length}`);
  }
  const { page, pageSize, offset } = paging(q);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const [{ total }] = await scope.tx.query<{ total: number }>(
    `select count(*)::int as total from spct_private.draws d join spct_private.prizes p on p.id = d.prize_id ${filter}`,
    params,
  );
  const order = q.get("sort") ? sorting(q, DRAW_SORTS, "drawn", "d.id") : "d.created_at desc, d.id desc";
  const rows = await scope.tx.query<DrawRow>(`${DRAW_SELECT} ${filter} order by ${order} limit ${pageSize} offset ${offset}`, params);
  return { status: 200, body: { items: await drawViews(scope, rows), total, page, pageSize } };
};

/** Extension: one stored draw, for replaying it on screen. Reading never draws. */
export const getDraw: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  if (!isUuid(req.params.id)) throw notFound("That draw doesn’t exist.");
  const draw = await drawById(scope, req.params.id);
  return { status: 200, body: result(draw, { id: draw.id }) };
};

const AWARD_SORTS: Record<string, string> = { drawn: "d.created_at", name: "a.last_name, a.first_name", batch: "a.batch_year", prize: "p.name" };

/** Extension: winners and claiming across draws. */
export const listAwards: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const q = req.query;
  const params: unknown[] = [];
  const where: string[] = [];
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    const n = params.length;
    where.push(`((a.first_name || ' ' || a.last_name) ilike $${n} or p.name ilike $${n} or p.sponsor ilike $${n})`);
  }
  const status = q.get("status");
  if (status === "unclaimed") where.push("w.void_at is null and w.claimed_at is null");
  if (status === "claimed") where.push("w.claimed_at is not null");
  if (status === "redrawn") where.push("w.void_at is not null");
  const batch = Number.parseInt(q.get("batch") ?? "", 10);
  if (Number.isInteger(batch)) {
    params.push(batch);
    where.push(`a.batch_year = $${params.length}`);
  }
  const { page, pageSize, offset } = paging(q);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const [{ total }] = await scope.tx.query<{ total: number }>(
    `select count(*)::int as total from spct_private.awards w join spct_private.draws d on d.id = w.draw_id
     join spct_private.prizes p on p.id = d.prize_id join spct_private.attendees a on a.id = w.attendee_id ${filter}`,
    params,
  );
  const order = q.get("sort") ? sorting(q, AWARD_SORTS, "drawn", "w.id") : "d.created_at desc, w.id desc";
  const rows = await scope.tx.query<AwardRow>(`${AWARD_SELECT} ${filter} order by ${order} limit ${pageSize} offset ${offset}`, params);
  return { status: 200, body: { items: rows.map(awardView), total, page, pageSize } };
};

/** Extension: the Raffle page's cards and the eligible count for the chosen filters. */
export const raffleSummary: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const event = await loadEvent(scope);
  const f = new Fields();
  const filter = parseFilter(event, { batch: req.query.get("batch") ? Number(req.query.get("batch")) : undefined, source: req.query.get("source") ?? undefined }, f);
  f.throwIfAny();
  const rules = currentRules(event, filter);
  const eligible = (await eligiblePool(scope, rules)).length;
  const [counts] = await scope.tx.query<{ left: number; winners: number; unclaimed: number; pending: number }>(
    `select
       coalesce((select sum(greatest(p.qty - (select count(*) from spct_private.awards w join spct_private.draws d on d.id = w.draw_id
          where d.prize_id = p.id and w.void_at is null), 0)) from spct_private.prizes p where not p.hidden), 0)::int as left,
       (select count(*)::int from spct_private.awards where void_at is null) as winners,
       (select count(*)::int from spct_private.awards where void_at is null and claimed_at is null) as unclaimed,
       (select count(*)::int from spct_private.duplicate_reviews where decision = 'pending') as pending`,
  );
  return {
    status: 200,
    body: result({
      drawOpen: isOpen(event, "draw", ctx.now()),
      rules,
      eligible,
      prizesLeft: counts.left,
      winners: counts.winners,
      unclaimed: counts.unclaimed,
      pendingDuplicates: counts.pending,
      maxWinners: MAX_WINNERS,
      latest: await latestDraw(scope),
    }),
  };
};

async function lockAward(scope: Scope, id: string) {
  if (!isUuid(id)) throw notFound("That award doesn’t exist.");
  const locked = await one<{ id: string }>(scope.tx, "select id from spct_private.awards where id = $1 for update", [id]);
  if (!locked) throw notFound("That award doesn’t exist.");
  return (await one<AwardRow>(scope.tx, `${AWARD_SELECT} where w.id = $1`, [id]))!;
}

/**
 * Replaces an absent winner: in one transaction the original is voided with a reason and a distinct
 * eligible person is drawn for the same prize. With nobody eligible, nothing changes.
 */
export const redraw: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const event = await loadEvent(scope);
  const f = new Fields();
  const o = object(req.body, "", ["reason", "batch", "source"], f);
  const why = text(o.reason, "reason", f, { required: true, max: 150, label: "a reason" });
  const filter = parseFilter(event, o, f);
  f.throwIfAny();
  requireOpen(event, "draw", ctx.now());

  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    await drawLock(scope);
    const original = await lockAward(scope, req.params.id);
    checkVersion(ctx, awardVersion(original));
    if (original.void_at) throw conflict("already_redrawn", "This result was already redrawn.");
    if (original.claimed_at) throw conflict("already_claimed", "This prize was already claimed; it can’t be redrawn.");
    const prize = await lockPrize(scope, original.prize_id);
    const rules = currentRules(event, filter);
    // The absent winner never replaces themselves, even when repeat wins are on.
    const pool = await eligiblePool(scope, rules, [original.attendee_id]);
    if (!pool.length) throw conflict("no_eligible", "Nobody else is eligible. The original winner stays.");
    const [winner] = pick(pool, 1);
    await scope.tx.query("update spct_private.awards set void_at = $2, void_by = $3, reason = $4 where id = $1", [
      original.id,
      ctx.now().toISOString(),
      staff.staffId,
      why,
    ]);
    const id = await insertDraw(scope, ctx, staff.staffId, prize.id, { ...rules, count: 1, replaces: original.id, reason: why! }, pool, [winner], original.id);
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: "raffle.redrawn",
      targetType: "award",
      targetId: original.id,
      details: { drawId: id, prizeId: prize.id, replaced: original.attendee_id, winner, eligible: pool.length, reason: why, rules },
    });
    const draw = await drawById(scope, id);
    return { status: 200, body: result(draw, { id, status: "drawn" }) };
  });
};

/** Records the pickup once, with the releasing staff member and time. */
export const releasePrize: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "raffle");
  const f = new Fields();
  if (req.body !== undefined && req.body !== null) object(req.body, "", [], f);
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body ?? null, async () => {
    const award = await lockAward(scope, req.params.id);
    checkVersion(ctx, awardVersion(award));
    if (award.void_at) throw conflict("award_redrawn", "This result was redrawn; the replacement winner claims the prize.");
    if (award.claimed_at) throw conflict("already_claimed", "This prize was already claimed.");
    await scope.tx.query("update spct_private.awards set claimed_at = $2, claimed_by = $3 where id = $1", [award.id, ctx.now().toISOString(), staff.staffId]);
    await audit(scope, ctx, { staffId: staff.staffId, action: "raffle.claimed", targetType: "award", targetId: award.id, details: { prizeId: award.prize_id, attendeeId: award.attendee_id } });
    const view = awardView((await one<AwardRow>(scope.tx, `${AWARD_SELECT} where w.id = $1`, [award.id]))!);
    return { status: 200, body: result(view, { id: view.id, version: view.version, status: view.status }) };
  });
};
