import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, notFound } from "../errors.ts";
import { loadEvent } from "../event.ts";
import { once } from "../idempotency.ts";
import { paging, sorting } from "../paging.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { Fields, isUuid, object, text, uuid } from "../validate.ts";
import { checkVersion } from "../version.ts";
import { currentRules, eligiblePool } from "./raffle.ts";
import { result, type Handler } from "./types.ts";

// Event day (Workflows.md E): seven manually updated stations, eight opening checks, incidents with an
// owner, priority, action history and resolution, and shift notes. Readiness is what staff report;
// nothing here measures it. Each change is audited, so no earlier note is lost. Offline recovery
// (backup rosters, arrival import) is deferred by the acceptance plan.

export const STATION_STATUSES = ["Unverified", "Ready", "Needs support", "Closed"] as const;
export const PRIORITIES = ["Normal", "High", "Urgent"] as const;
export const INCIDENT_STATUSES = ["Open", "In progress", "Resolved"] as const;

/** The opening checklist from v29, one per team. */
export const CHECKS = [
  { key: "gates", team: "Attendance", text: "Test a QR pass and confirm staff at both gates." },
  { key: "rosters", team: "Registration", text: "Print backup rosters and number the walk-in sheets." },
  { key: "cash", team: "Treasury", text: "Verify starting cash and receipt numbers with a second staff member." },
  { key: "pickup", team: "Releasing", text: "Count reserved merchandise and assign a single fallback pickup desk." },
  { key: "raffle", team: "Raffle", text: "Review raffle rules and reconcile outstanding arrivals." },
  { key: "stage", team: "Stage", text: "Test the venue screen and print the program." },
  { key: "power", team: "Technical", text: "Charge scanners and test backup connectivity." },
  { key: "safety", team: "Event lead", text: "Brief station leads on first aid and venue emergency procedures." },
] as const;

const iso = (v: string | null | undefined) => (v ? new Date(v).toISOString() : null);
const actorOf = (staffId: string) => `staff:${staffId}`;

interface OperationRow {
  id: string;
  kind: "check" | "incident" | "handover" | "station_update";
  station_id: string | null;
  station: string | null;
  title: string;
  owner_label: string | null;
  priority: string | null;
  status: string;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string | null;
  updated_by: string | null;
  version: number;
}

// The latest audited change gives "updated" time and person without a column for it.
const OPERATION_SELECT = `select o.id, o.kind, o.station_id, st.label as station, o.title, o.owner_label, o.priority, o.status, o.note,
  s.display_name as created_by, o.created_at, o.version, last.created_at as updated_at, last.by as updated_by
  from spct_private.operations o
  join spct_private.staff s on s.id = o.staff_id
  left join spct_private.stations st on st.id = o.station_id
  left join lateral (select l.created_at, ls.display_name as by from spct_private.audit_log l
    left join spct_private.staff ls on ls.id = l.staff_id
    where l.target_type = 'operation' and l.target_id = o.id order by l.created_at desc, l.id desc limit 1) last on true`;

const operationView = (o: OperationRow) => ({
  id: o.id,
  kind: o.kind,
  stationId: o.station_id,
  station: o.station,
  title: o.title,
  ownerLabel: o.owner_label,
  priority: o.priority,
  status: o.status,
  note: o.note,
  createdBy: o.created_by,
  createdAt: iso(o.created_at),
  updatedAt: iso(o.updated_at) ?? iso(o.created_at),
  updatedBy: o.updated_by ?? o.created_by,
  version: o.version,
});

const KINDS = ["check", "incident", "handover", "station_update"];
const OP_SORTS: Record<string, string> = { created: "o.created_at", priority: "o.priority", status: "o.status", title: "o.title" };

export const listOperations: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "operations");
  const q = req.query;
  const params: unknown[] = [];
  const where: string[] = [];
  const kind = q.get("kind");
  if (kind && KINDS.includes(kind)) {
    params.push(kind);
    where.push(`o.kind = $${params.length}`);
  }
  const status = q.get("status");
  if (status === "open") where.push("o.kind = 'incident' and o.status <> 'Resolved'");
  else if (status) {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  }
  const search = q.get("q")?.trim();
  if (search) {
    params.push(`%${search}%`);
    const n = params.length;
    where.push(`(o.title ilike $${n} or o.owner_label ilike $${n} or o.note ilike $${n} or st.label ilike $${n} or o.priority ilike $${n} or o.status ilike $${n})`);
  }
  const { page, pageSize, offset } = paging(q);
  const filter = where.length ? `where ${where.join(" and ")}` : "";
  const [{ total }] = await scope.tx.query<{ total: number }>(
    `select count(*)::int as total from spct_private.operations o left join spct_private.stations st on st.id = o.station_id ${filter}`,
    params,
  );
  const order = q.get("sort") ? sorting(q, OP_SORTS, "created", "o.id") : "o.created_at desc, o.id desc";
  const rows = await scope.tx.query<OperationRow>(`${OPERATION_SELECT} ${filter} order by ${order} limit ${pageSize} offset ${offset}`, params);
  return { status: 200, body: { items: rows.map(operationView), total, page, pageSize } };
};

async function history(scope: Scope, id: string) {
  const rows = await scope.tx.query<{ action: string; details: Record<string, unknown>; created_at: string; by: string | null }>(
    `select l.action, l.details, l.created_at, s.display_name as by from spct_private.audit_log l
     left join spct_private.staff s on s.id = l.staff_id
     where l.target_type = 'operation' and l.target_id = $1 order by l.created_at desc, l.id desc`,
    [id],
  );
  return rows.map((r) => ({ action: r.action, at: iso(r.created_at), by: r.by, ...r.details }));
}

/** Extension: one record with every audited change, newest first. */
export const getOperation: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "operations");
  if (!isUuid(req.params.id)) throw notFound("That record doesn’t exist.");
  const row = await one<OperationRow>(scope.tx, `${OPERATION_SELECT} where o.id = $1`, [req.params.id]);
  if (!row) throw notFound("That record doesn’t exist.");
  return { status: 200, body: result({ ...operationView(row), history: await history(scope, row.id) }, { id: row.id, version: row.version }) };
};

function oneOf<T extends readonly string[]>(value: unknown, path: string, list: T, f: Fields, fallback?: T[number]): T[number] | undefined {
  if (value === undefined) return fallback;
  if (!list.includes(value as string)) {
    f.add(path, `Choose ${list.join(", ")}.`);
    return undefined;
  }
  return value as T[number];
}

async function stationExists(scope: Scope, id: string | null | undefined) {
  if (!id) return;
  if (!(await one(scope.tx, "select 1 from spct_private.stations where id = $1", [id]))) throw notFound("That station doesn’t exist.");
}

/**
 * Adds a record: an incident, a shift note, an opening check confirmed, or a station's reported
 * status. A station update also changes the station (If-Match: the station's version) and stays as history.
 */
export const createRecord: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "operations");
  const f = new Fields();
  const raw = (req.body ?? {}) as Record<string, unknown>;
  const kind = raw.kind;
  if (!KINDS.includes(kind as string)) {
    f.add("kind", "Choose check, incident, handover or station_update.");
    f.throwIfAny();
  }
  const fieldsFor: Record<string, string[]> = {
    incident: ["kind", "title", "stationId", "ownerLabel", "priority", "status", "note"],
    handover: ["kind", "ownerLabel", "note"],
    check: ["kind", "check"],
    station_update: ["kind", "stationId", "status", "ownerLabel", "note"],
  };
  const o = object(req.body, "", fieldsFor[kind as string], f);

  if (kind === "incident") {
    const title = text(o.title, "title", f, { required: true, max: 120, label: "a short description" });
    const stationId = o.stationId === undefined || o.stationId === null ? null : uuid(o.stationId, "stationId", f);
    const ownerLabel = text(o.ownerLabel, "ownerLabel", f, { required: true, max: 80, label: "who it’s assigned to" });
    const priority = oneOf(o.priority, "priority", PRIORITIES, f, "Normal");
    const status = oneOf(o.status, "status", INCIDENT_STATUSES, f, "Open");
    const note = text(o.note, "note", f, { required: true, max: 500, label: "the action taken or next step" });
    f.throwIfAny();
    return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
      await stationExists(scope, stationId);
      const id = crypto.randomUUID();
      await scope.tx.query(
        `insert into spct_private.operations (event_id, id, kind, station_id, title, owner_label, priority, status, note, staff_id, created_at)
         values ($1, $2, 'incident', $3, $4, $5, $6, $7, $8, $9, $10)`,
        [scope.eventId, id, stationId, title, ownerLabel, priority, status, note, staff.staffId, ctx.now().toISOString()],
      );
      await audit(scope, ctx, { staffId: staff.staffId, action: "incident.logged", targetType: "operation", targetId: id, details: { title, stationId, ownerLabel, priority, status, note } });
      return created(scope, id);
    });
  }

  if (kind === "handover") {
    const ownerLabel = text(o.ownerLabel, "ownerLabel", f, { required: true, max: 80, label: "the incoming lead" });
    const note = text(o.note, "note", f, { required: true, max: 500, label: "the pending task or instruction" });
    f.throwIfAny();
    return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
      const id = crypto.randomUUID();
      await scope.tx.query(
        `insert into spct_private.operations (event_id, id, kind, title, owner_label, status, note, staff_id, created_at)
         values ($1, $2, 'handover', 'Shift handover', $3, 'Noted', $4, $5, $6)`,
        [scope.eventId, id, ownerLabel, note, staff.staffId, ctx.now().toISOString()],
      );
      await audit(scope, ctx, { staffId: staff.staffId, action: "handover.noted", targetType: "operation", targetId: id, details: { ownerLabel, note } });
      return created(scope, id);
    });
  }

  if (kind === "check") {
    const key = text(o.check, "check", f, { required: true, max: 20, label: "the check" });
    const check = CHECKS.find((c) => c.key === key);
    if (key && !check) f.add("check", `Choose one of: ${CHECKS.map((c) => c.key).join(", ")}.`);
    f.throwIfAny();
    return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
      // One row per check; later confirmations and reopenings are edits of it.
      await scope.tx.query("select pg_advisory_xact_lock(hashtextextended('spct.check:' || $1 || ':' || $2, 0))", [scope.eventId, check!.key]);
      const existing = await one<{ id: string }>(scope.tx, "select id from spct_private.operations where kind = 'check' and title = $1", [check!.key]);
      if (existing) throw conflict("check_exists", "This check is already on record. Reopen or confirm it there.");
      const id = crypto.randomUUID();
      await scope.tx.query(
        `insert into spct_private.operations (event_id, id, kind, title, owner_label, status, staff_id, created_at)
         values ($1, $2, 'check', $3, $4, 'Done', $5, $6)`,
        [scope.eventId, id, check!.key, check!.team, staff.staffId, ctx.now().toISOString()],
      );
      await audit(scope, ctx, { staffId: staff.staffId, action: "check.confirmed", targetType: "operation", targetId: id, details: { check: check!.key, status: "Done" } });
      return created(scope, id);
    });
  }

  // station_update
  const stationId = uuid(o.stationId, "stationId", f);
  const status = oneOf(o.status, "status", STATION_STATUSES, f);
  if (o.status === undefined) f.add("status", "Choose the station’s status.");
  const ownerLabel = text(o.ownerLabel, "ownerLabel", f, { required: true, max: 80, label: "the station lead" });
  const note = text(o.note, "note", f, { max: 500 });
  f.throwIfAny();
  return once(scope, ctx, { method: "POST", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const station = await one<{ label: string; status: string; lead: string | null; version: number }>(
      scope.tx,
      "select label, status, lead, version from spct_private.stations where id = $1 for update",
      [stationId],
    );
    if (!station) throw notFound("That station doesn’t exist.");
    checkVersion(ctx, station.version);
    const now = ctx.now().toISOString();
    await scope.tx.query("update spct_private.stations set status = $2, lead = $3, updated_at = $4, version = version + 1 where id = $1", [
      stationId,
      status,
      ownerLabel,
      now,
    ]);
    const id = crypto.randomUUID();
    await scope.tx.query(
      `insert into spct_private.operations (event_id, id, kind, station_id, title, owner_label, status, note, staff_id, created_at)
       values ($1, $2, 'station_update', $3, $4, $5, $6, $7, $8, $9)`,
      [scope.eventId, id, stationId, station.label, ownerLabel, status, note ?? null, staff.staffId, now],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: "station.updated",
      targetType: "operation",
      targetId: id,
      details: { stationId, before: { status: station.status, lead: station.lead }, after: { status, lead: ownerLabel }, note: note ?? null },
    });
    return created(scope, id);
  });
};

async function created(scope: Scope, id: string) {
  const row = (await one<OperationRow>(scope.tx, `${OPERATION_SELECT} where o.id = $1`, [id]))!;
  return { status: 200, body: result(operationView(row), { id, version: row.version, status: row.status }) };
}

/**
 * Edits an incident (every save carries a note, and the audit keeps the earlier values) or reopens and
 * confirms a check. Shift notes and station updates are history and never change.
 */
export const updateRecord: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "operations");
  if (!isUuid(req.params.id)) throw notFound("That record doesn’t exist.");
  return once(scope, ctx, { method: "PATCH", path: req.path, actor: actorOf(staff.staffId) }, req.body, async () => {
    const before = await one<OperationRow>(scope.tx, "select * from spct_private.operations where id = $1 for update", [req.params.id]);
    if (!before) throw notFound("That record doesn’t exist.");
    const f = new Fields();
    if (before.kind === "handover" || before.kind === "station_update") throw conflict("read_only", "Shift notes and station updates are kept as history. Add a new one instead.");
    checkVersion(ctx, before.version);

    if (before.kind === "check") {
      const o = object(req.body, "", ["status"], f);
      const status = oneOf(o.status, "status", ["Open", "Done"] as const, f);
      if (o.status === undefined) f.add("status", "Choose Open or Done.");
      f.throwIfAny();
      if (status === before.status) throw conflict("unchanged", status === "Done" ? "This check is already confirmed." : "This check is already open.");
      await scope.tx.query("update spct_private.operations set status = $2, version = version + 1 where id = $1", [before.id, status]);
      await audit(scope, ctx, { staffId: staff.staffId, action: status === "Done" ? "check.confirmed" : "check.reopened", targetType: "operation", targetId: before.id, details: { check: before.title, status } });
      return created(scope, before.id);
    }

    const o = object(req.body, "", ["title", "stationId", "ownerLabel", "priority", "status", "note"], f);
    const title = o.title === undefined ? undefined : text(o.title, "title", f, { required: true, max: 120, label: "a short description" });
    const stationId = o.stationId === undefined ? undefined : o.stationId === null ? null : uuid(o.stationId, "stationId", f);
    const ownerLabel = o.ownerLabel === undefined ? undefined : text(o.ownerLabel, "ownerLabel", f, { required: true, max: 80, label: "who it’s assigned to" });
    const priority = oneOf(o.priority, "priority", PRIORITIES, f);
    const status = oneOf(o.status, "status", INCIDENT_STATUSES, f);
    const note = text(o.note, "note", f, { required: true, max: 500, label: "the action taken or next step" });
    f.throwIfAny();
    await stationExists(scope, stationId);
    const after = {
      title: title ?? before.title,
      stationId: stationId === undefined ? before.station_id : stationId,
      ownerLabel: ownerLabel ?? before.owner_label,
      priority: priority ?? before.priority,
      status: status ?? before.status,
      note: note!,
    };
    await scope.tx.query(
      `update spct_private.operations set title = $2, station_id = $3, owner_label = $4, priority = $5, status = $6, note = $7, version = version + 1
       where id = $1`,
      [before.id, after.title, after.stationId, after.ownerLabel, after.priority, after.status, after.note],
    );
    await audit(scope, ctx, {
      staffId: staff.staffId,
      action: after.status === "Resolved" && before.status !== "Resolved" ? "incident.resolved" : "incident.updated",
      targetType: "operation",
      targetId: before.id,
      details: {
        before: { title: before.title, stationId: before.station_id, ownerLabel: before.owner_label, priority: before.priority, status: before.status, note: before.note },
        ...after,
      },
    });
    return created(scope, before.id);
  });
};

/**
 * Extension: the Event day overview and the private shift summary. `?download=1` is the handover
 * file the lead takes away, so that read is audited.
 */
export const operationsSummary: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "operations");
  const event = await loadEvent(scope);
  const stations = await scope.tx.query<{ id: string; label: string; status: string; lead: string | null; updated_at: string | null; version: number }>(
    "select id, label, status, lead, updated_at, version from spct_private.stations order by label",
  );
  const checkRows = await scope.tx.query<OperationRow>(`${OPERATION_SELECT} where o.kind = 'check'`);
  const checks = CHECKS.map((c) => {
    const row = checkRows.find((r) => r.title === c.key);
    return {
      ...c,
      id: row?.id ?? null,
      done: row?.status === "Done",
      by: row ? (row.updated_by ?? row.created_by) : null,
      at: row ? (iso(row.updated_at) ?? iso(row.created_at)) : null,
      version: row?.version ?? null,
    };
  });
  const incidents = await scope.tx.query<OperationRow>(
    `${OPERATION_SELECT} where o.kind = 'incident' and o.status <> 'Resolved'
     order by case o.priority when 'Urgent' then 0 when 'High' then 1 else 2 end, o.created_at desc, o.id`,
  );
  const handovers = await scope.tx.query<OperationRow>(`${OPERATION_SELECT} where o.kind = 'handover' order by o.created_at desc, o.id desc limit 20`);
  const [counts] = await scope.tx.query<{ active: number; present: number; awaiting: number }>(
    `select (select count(*)::int from spct_private.attendees where status = 'active') as active,
            (select count(*)::int from spct_private.attendance h join spct_private.attendees a on a.id = h.attendee_id
             where h.void_at is null and a.status = 'active') as present,
            (select count(*)::int from spct_private.v_order_status where payment = 'paid' and pickup in ('unclaimed', 'ready', 'partial')) as awaiting`,
  );
  const eligible = (await eligiblePool(scope, currentRules(event, {}))).length;
  if (req.query.get("download") === "1") {
    await audit(scope, ctx, { staffId: staff.staffId, action: "operations.summary_downloaded", targetType: "event", targetId: scope.eventId, details: {} });
  }
  return {
    status: 200,
    body: result({
      event: { title: event.title, venue: event.venue, startsAt: event.starts_at, zone: event.zone },
      generatedAt: ctx.now().toISOString(),
      generatedBy: staff.name,
      stations: stations.map((s) => ({ id: s.id, label: s.label, status: s.status, lead: s.lead, updatedAt: iso(s.updated_at), version: s.version })),
      ready: stations.filter((s) => s.status === "Ready").length,
      checks,
      checksDone: checks.filter((c) => c.done).length,
      openIncidents: incidents.map(operationView),
      handovers: handovers.map(operationView),
      present: counts.present,
      active: counts.active,
      awaitingPickup: counts.awaiting,
      eligible,
    }),
  };
};
