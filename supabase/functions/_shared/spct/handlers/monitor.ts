import { audit } from "../audit.ts";
import type { Ctx } from "../context.ts";
import { hmac, randomReference, randomToken } from "../crypto.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { ApiError, conflict, isUniqueViolation, notFound } from "../errors.ts";
import { isOpen, loadEvent, requireOpen } from "../event.ts";
import { once } from "../idempotency.ts";
import { displayName } from "../people.ts";
import { can, requirePermission, requireStaff } from "../staff.ts";
import { boolean, Fields, integer, isUuid, object, text } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { drawById, latestDraw } from "./raffle.ts";
import { result, type Handler } from "./types.ts";

// The live event monitor (staff, `monitor`) and the venue display it drives. The display reads a
// whitelisted projection through a paired, display-only grant; it never sees a staff session,
// contact details, pass tokens or order lists (Architecture.md).

export const SCENES = ["attendance", "batches", "program", "announcement", "raffle", "sponsors"] as const;
type Scene = (typeof SCENES)[number];
const SECONDS = [5, 10, 15, 20, 30, 60];
/** A paired screen that hasn't refreshed for this long is reported as stale to the operator. */
export const STALE_AFTER_SECONDS = 60;
/** How often the screen asks for a fresh projection. */
const REFRESH_SECONDS = 10;
const CODE_MINUTES = 10;

export interface DisplayState {
  scene: Scene;
  hold: boolean;
  cycle: boolean;
  seconds: number;
  /** When rotation last restarted; the screen counts slides from here, so rotating needs no writes. */
  changedAt: string;
  program: string;
  upNext: string;
  notice: string;
  /** Winners' names on the raffle slide; off by default (batch and prize only). */
  shareNames: boolean;
  /** A stored draw to show on the raffle slide; the latest when null. Showing never draws. */
  drawId: string | null;
}

const DEFAULT_STATE = (now: Date): DisplayState => ({
  scene: "attendance",
  hold: false,
  cycle: true,
  seconds: 15,
  changedAt: now.toISOString(),
  program: "",
  upNext: "",
  notice: "",
  shareNames: false,
  drawId: null,
});

async function loadState(scope: Scope, ctx: Ctx, lock = false): Promise<{ state: DisplayState; version: number; exists: boolean }> {
  const row = await one<{ scene: string; payload: Partial<DisplayState>; version: number }>(
    scope.tx,
    `select scene, payload, version from spct_private.display_state${lock ? " for update" : ""}`,
  );
  if (!row) return { state: DEFAULT_STATE(ctx.now()), version: 0, exists: false };
  return { state: { ...DEFAULT_STATE(ctx.now()), ...row.payload, scene: row.scene as Scene }, version: row.version, exists: true };
}

/** Counts only: registered, present, attendance and the leading batches. */
async function liveNumbers(scope: Scope) {
  const [totals] = await scope.tx.query<{ registered: number; present: number }>(
    `select (select count(*)::int from spct_private.attendees where status = 'active') as registered,
            (select count(*)::int from spct_private.attendance h join spct_private.attendees a on a.id = h.attendee_id
             where h.void_at is null and a.status = 'active') as present`,
  );
  const batches = await scope.tx.query<{ year: number; n: number }>(
    `select a.batch_year as year, count(*)::int as n from spct_private.attendance h join spct_private.attendees a on a.id = h.attendee_id
     where h.void_at is null and a.status = 'active' group by a.batch_year order by n desc, year desc`,
  );
  return {
    registered: totals.registered,
    present: totals.present,
    percent: totals.registered ? Math.round((totals.present / totals.registered) * 100) : 0,
    batchesPresent: batches.length,
    topBatches: batches.slice(0, 5),
  };
}

/** Distinct sponsors of the visible prizes, for the "With gratitude" slide. */
async function sponsors(scope: Scope) {
  const rows = await scope.tx.query<{ sponsor: string }>(
    "select distinct sponsor from spct_private.prizes where not hidden and sponsor is not null order by sponsor limit 6",
  );
  return rows.map((r) => r.sponsor);
}

async function raffleSlide(scope: Scope, state: DisplayState, names: boolean) {
  // Draws are never deleted, so a stored id always resolves.
  const draw = state.drawId ? await drawById(scope, state.drawId) : await latestDraw(scope);
  if (!draw) return null;
  return {
    code: draw.code,
    prize: draw.prize.name,
    sponsor: draw.prize.sponsor,
    // A redrawn result is never shown as a winner.
    winners: draw.winners.filter((w) => w.status !== "redrawn").map((w) => ({ name: names ? w.name : null, batch: w.batch })),
  };
}

const iso = (v: string | null | undefined) => (v ? new Date(v).toISOString() : null);

interface PairingRow {
  id: string;
  label: string;
  code_expires_at: string;
  grant_hours: number;
  paired_at: string | null;
  expires_at: string | null;
  last_seen_at: string | null;
  revoked_at: string | null;
  created_at: string;
  created_by: string;
}

function pairingView(p: PairingRow, now: Date) {
  const t = now.getTime();
  const status = p.revoked_at
    ? "revoked"
    : p.paired_at
      ? new Date(p.expires_at!).getTime() <= t
        ? "expired"
        : "active"
      : new Date(p.code_expires_at).getTime() <= t
        ? "expired"
        : "waiting";
  const seen = p.last_seen_at ?? p.paired_at;
  return {
    id: p.id,
    label: p.label,
    status,
    createdAt: iso(p.created_at),
    createdBy: p.created_by,
    codeExpiresAt: iso(p.code_expires_at),
    grantHours: p.grant_hours,
    pairedAt: iso(p.paired_at),
    expiresAt: iso(p.expires_at),
    lastSeenAt: iso(p.last_seen_at),
    stale: status === "active" && !!seen && t - new Date(seen).getTime() > STALE_AFTER_SECONDS * 1000,
  };
}

export const monitorSnapshot: Handler = async (scope, ctx) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "monitor");
  const event = await loadEvent(scope);
  const { state, version } = await loadState(scope, ctx);
  const names = can(staff, "check", "registrations");
  const arrivals = await scope.tx.query<{ first_name: string; last_name: string; suffix: string | null; batch_year: number; arrived_at: string }>(
    `select a.first_name, a.last_name, a.suffix, a.batch_year, h.arrived_at from spct_private.attendance h
     join spct_private.attendees a on a.id = h.attendee_id where h.void_at is null and a.status = 'active'
     order by h.arrived_at desc, h.id desc limit 5`,
  );
  const pairings = await scope.tx.query<PairingRow>(
    `select p.id, p.label, p.code_expires_at, p.grant_hours, p.paired_at, p.expires_at, p.last_seen_at, p.revoked_at, p.created_at,
       s.display_name as created_by
     from spct_private.display_pairings p join spct_private.staff s on s.id = p.staff_id
     order by p.created_at desc, p.id desc limit 20`,
  );
  const now = ctx.now();
  return {
    status: 200,
    body: result(
      {
        wallOpen: isOpen(event, "wall", now),
        state,
        stats: await liveNumbers(scope),
        // Committee-only: names for staff who may see attendance, otherwise just the batch.
        arrivals: arrivals.map((r) => ({ name: names ? displayName(r) : null, batch: r.batch_year, arrivedAt: iso(r.arrived_at) })),
        raffle: await raffleSlide(scope, state, true),
        sponsors: await sponsors(scope),
        pairings: pairings.map((p) => pairingView(p, now)),
        scenes: SCENES,
        staleAfterSeconds: STALE_AFTER_SECONDS,
        serverTime: now.toISOString(),
      },
      { version },
    ),
  };
};

/** The operator's controls. If-Match is the display state's version ("0" before the first change). */
export const updateDisplay: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "monitor");
  const f = new Fields();
  const o = object(req.body, "", ["scene", "hold", "cycle", "seconds", "program", "upNext", "notice", "shareNames", "drawId"], f);
  if (!Object.keys(o).length) f.add("body", "Change at least one setting.");
  if (o.scene !== undefined && !SCENES.includes(o.scene as Scene)) f.add("scene", `Choose one of: ${SCENES.join(", ")}.`);
  const hold = boolean(o.hold, "hold", f, false);
  const cycle = boolean(o.cycle, "cycle", f, false);
  const seconds = integer(o.seconds, "seconds", f);
  if (seconds !== undefined && !SECONDS.includes(seconds)) f.add("seconds", "Choose 5, 10, 15, 20, 30 or 60 seconds.");
  const program = o.program === undefined ? undefined : (text(o.program, "program", f, { max: 64 }) ?? "");
  const upNext = o.upNext === undefined ? undefined : (text(o.upNext, "upNext", f, { max: 64 }) ?? "");
  const notice = o.notice === undefined ? undefined : (text(o.notice, "notice", f, { max: 145 }) ?? "");
  const shareNames = boolean(o.shareNames, "shareNames", f, false);
  if (o.drawId !== undefined && o.drawId !== null && !isUuid(o.drawId)) f.add("drawId", "Send a draw id or null.");
  f.throwIfAny();

  return once(scope, ctx, { method: "PATCH", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const { state, version, exists } = await loadState(scope, ctx, true);
    checkVersion(ctx, version);
    if (typeof o.drawId === "string" && !(await one(scope.tx, "select 1 from spct_private.draws where id = $1", [o.drawId]))) {
      throw notFound("That draw doesn’t exist.");
    }
    const next: DisplayState = {
      ...state,
      ...(o.scene !== undefined ? { scene: o.scene as Scene } : {}),
      ...(hold !== undefined ? { hold } : {}),
      ...(cycle !== undefined ? { cycle } : {}),
      ...(seconds !== undefined ? { seconds } : {}),
      ...(program !== undefined ? { program } : {}),
      ...(upNext !== undefined ? { upNext } : {}),
      ...(notice !== undefined ? { notice } : {}),
      ...(shareNames !== undefined ? { shareNames } : {}),
      ...(o.drawId !== undefined ? { drawId: (o.drawId as string | null)?.toLowerCase() ?? null } : {}),
    };
    // Picking a slide, holding or resuming restarts the rotation clock.
    if (o.scene !== undefined || hold !== undefined || cycle !== undefined || seconds !== undefined) next.changedAt = ctx.now().toISOString();
    const { scene, ...payload } = next;
    const row = exists
      ? await one<{ version: number }>(
          scope.tx,
          "update spct_private.display_state set scene = $1, payload = $2, staff_id = $3, version = version + 1 returning version",
          [scene, JSON.stringify(payload), staff.staffId],
        )
      : await one<{ version: number }>(
          scope.tx,
          "insert into spct_private.display_state (event_id, id, scene, payload, staff_id) values ($1, $2, $3, $4, $5) returning version",
          [scope.eventId, crypto.randomUUID(), scene, JSON.stringify(payload), staff.staffId],
        ).catch((e) => {
          // Two operators made the very first change at once: the other one won.
          if (isUniqueViolation(e)) throw new ApiError(412, "stale", "Someone else changed the display just now. Reload and try again.");
          throw e;
        });
    const changed = Object.keys(o);
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: "display.updated",
      targetType: "display",
      details: { changed, scene, hold: next.hold, shareNames: next.shareNames },
    });
    return { status: 200, body: result(next, { version: row!.version }) };
  });
};

const codeHash = (ctx: Ctx, code: string) => hmac(ctx.cfg.lookupKey, `display-code:${code}`);
const grantHash = (ctx: Ctx, token: string) => hmac(ctx.cfg.lookupKey, `display-grant:${token}`);

/** Extension: a one-time pairing code for a venue screen, valid for ten minutes. Shown once. */
export const createPairing: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "monitor");
  const f = new Fields();
  const o = object(req.body, "", ["label", "hours"], f);
  const label = text(o.label, "label", f, { required: true, max: 60, label: "a name for the screen" });
  const hours = o.hours === undefined ? 12 : integer(o.hours, "hours", f, { min: 1, max: 24 });
  f.throwIfAny();
  const event = await loadEvent(scope);
  requireOpen(event, "wall", ctx.now());
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    const id = crypto.randomUUID();
    const code = randomReference(8);
    const expires = new Date(ctx.now().getTime() + CODE_MINUTES * 60 * 1000).toISOString();
    await scope.tx.query(
      `insert into spct_private.display_pairings (event_id, id, label, code_hash, code_expires_at, grant_hours, staff_id, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [scope.eventId, id, label, await codeHash(ctx, code), expires, hours, staff.staffId, ctx.now().toISOString()],
    );
    await audit(scope, ctx, { staffId: staff.staffId, action: "display.pairing_created", targetType: "display_pairing", targetId: id, details: { label, hours } });
    return { status: 200, body: result({ id, label, code: `${code.slice(0, 4)}-${code.slice(4)}`, codeExpiresAt: expires, grantHours: hours }, { id, status: "waiting" }) };
  });
};

/** Extension: ends a screen's grant (or an unused code) at once; the screen notices on its next refresh. */
export const revokePairing: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "monitor");
  if (!isUuid(req.params.id)) throw notFound("That screen doesn’t exist.");
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body ?? null, async () => {
    const row = await one<{ revoked_at: string | null; label: string }>(
      scope.tx,
      "select revoked_at, label from spct_private.display_pairings where id = $1 for update",
      [req.params.id],
    );
    if (!row) throw notFound("That screen doesn’t exist.");
    if (row.revoked_at) throw conflict("already_revoked", "This screen was already disconnected.");
    await scope.tx.query("update spct_private.display_pairings set revoked_at = $2, revoked_by = $3 where id = $1", [
      req.params.id,
      ctx.now().toISOString(),
      staff.staffId,
    ]);
    await audit(scope, ctx, { staffId: staff.staffId, action: "display.revoked", targetType: "display_pairing", targetId: req.params.id, details: { label: row.label } });
    return { status: 200, body: result({ id: req.params.id }, { id: req.params.id, status: "revoked" }) };
  });
};

/** Extension, no sign-in: the venue screen trades a pairing code for its display-only grant. */
export const pairDisplay: Handler = async (scope, ctx, req) => {
  const f = new Fields();
  const o = object(req.body, "", ["code"], f);
  const raw = text(o.code, "code", f, { required: true, max: 20, label: "the pairing code" });
  f.throwIfAny();
  const code = raw!.toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  // Not through once(): a stored reply would keep the grant. The code is single-use, so a retry
  // after a lost answer gets a fresh code from the operator, like the sign-in exchanges.
  const now = ctx.now();
  const row = await one<{ id: string; grant_hours: number; label: string }>(
    scope.tx,
    `select id, grant_hours, label from spct_private.display_pairings
     where code_hash = $1 and token_hash is null and revoked_at is null and code_expires_at > $2 for update`,
    [await codeHash(ctx, code), now.toISOString()],
  );
  // One answer for unknown, used, revoked and expired codes.
  if (!row) throw new ApiError(409, "code_invalid", "That code didn’t work. Ask the monitor operator for a new one.");
  const token = randomToken();
  const expires = new Date(now.getTime() + row.grant_hours * 60 * 60 * 1000);
  await scope.tx.query(
    "update spct_private.display_pairings set token_hash = $2, paired_at = $3, expires_at = $4, last_seen_at = $3 where id = $1",
    [row.id, await grantHash(ctx, token), now.toISOString(), expires.toISOString()],
  );
  await audit(scope, ctx, { action: "display.paired", targetType: "display_pairing", targetId: row.id, details: { label: row.label } });
  return {
    status: 200,
    body: result({ label: row.label, expiresAt: expires.toISOString() }, { id: row.id, status: "active" }),
    sessions: [{ kind: "display" as const, token, maxAge: row.grant_hours * 60 * 60 }],
  };
};

/**
 * Extension, display grant only: the public-safe projection. Re-checks the grant on every refresh.
 * While held it returns the holding screen and nothing else.
 */
export const displayFeed: Handler = async (scope, ctx) => {
  const now = ctx.now();
  const pairing = ctx.displayToken
    ? await one<{ id: string; expires_at: string }>(
        scope.tx,
        `update spct_private.display_pairings set last_seen_at = $2
         where token_hash = $1 and revoked_at is null and expires_at > $2 returning id, expires_at`,
        [await grantHash(ctx, ctx.displayToken), now.toISOString()],
      )
    : undefined;
  if (!pairing) {
    return {
      status: 401,
      body: { code: "display_unpaired", message: "This screen isn’t paired. Enter a new code from the Live event monitor.", requestId: ctx.requestId },
      sessions: ctx.displayToken ? [{ kind: "display", token: null }] : [],
    };
  }
  const event = await loadEvent(scope);
  const base = {
    title: event.title,
    slogan: event.settings.slogan ?? null,
    zone: event.zone,
    serverTime: now.toISOString(),
    expiresAt: iso(pairing.expires_at),
    refreshSeconds: REFRESH_SECONDS,
  };
  if (!isOpen(event, "wall", now)) return { status: 200, body: result({ ...base, open: false }) };
  const { state } = await loadState(scope, ctx);
  if (state.hold) return { status: 200, body: result({ ...base, open: true, hold: true }) };
  return {
    status: 200,
    body: result({
      ...base,
      open: true,
      hold: false,
      scene: state.scene,
      cycle: state.cycle,
      seconds: state.seconds,
      changedAt: state.changedAt,
      program: state.program,
      upNext: state.upNext,
      notice: state.notice,
      scenes: SCENES,
      stats: await liveNumbers(scope),
      raffle: await raffleSlide(scope, state, state.shareNames),
      sponsors: await sponsors(scope),
    }),
  };
};
