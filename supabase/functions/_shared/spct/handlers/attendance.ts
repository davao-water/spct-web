import { audit } from "../audit.ts";
import type { Scope } from "../db.ts";
import { one } from "../db.ts";
import { conflict, notFound } from "../errors.ts";
import { isOpen, loadEvent, requireOpen } from "../event.ts";
import { once } from "../idempotency.ts";
import { displayName, findPassHolder } from "../people.ts";
import { requirePermission, requireStaff } from "../staff.ts";
import { batchYear, boolean, email, Fields, isUuid, object, personName, phone, reason, text, uuid } from "../validate.ts";
import { registerPeople } from "./registration.ts";
import { result, type Handler } from "./types.ts";

async function station(scope: Scope, id: string) {
  const row = await one<{ id: string; label: string }>(scope.tx, "select id, label from spct_private.stations where id = $1", [id]);
  if (!row) throw notFound("That station doesn’t exist.");
  return row;
}

interface Admission {
  outcome: "admitted" | "already";
  attendanceId: string;
  arrivedAt: string;
  station: string;
}

/**
 * Admits one person once. The attendee row is locked first, so two gates scanning the same pass
 * serialise: the second sees the first arrival and returns it unchanged. The partial unique index
 * is the last guard.
 */
async function admit(scope: Scope, staffId: string, attendeeId: string, stationId: string, method: string, now: Date): Promise<Admission> {
  await scope.tx.query("select 1 from spct_private.attendees where id = $1 for update", [attendeeId]);
  const existing = await one<{ id: string; arrived_at: string; label: string }>(
    scope.tx,
    `select h.id, h.arrived_at, s.label from spct_private.attendance h join spct_private.stations s on s.id = h.station_id
     where h.attendee_id = $1 and h.void_at is null`,
    [attendeeId],
  );
  if (existing) {
    return { outcome: "already", attendanceId: existing.id, arrivedAt: new Date(existing.arrived_at).toISOString(), station: existing.label };
  }
  const id = crypto.randomUUID();
  await scope.tx.query(
    `insert into spct_private.attendance (event_id, id, attendee_id, station_id, method, arrived_at, staff_id)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [scope.eventId, id, attendeeId, stationId, method, now.toISOString(), staffId],
  );
  const label = (await one<{ label: string }>(scope.tx, "select label from spct_private.stations where id = $1", [stationId]))!.label;
  return { outcome: "admitted", attendanceId: id, arrivedAt: now.toISOString(), station: label };
}

const REFUSAL: Record<string, string> = {
  review: "This registration is waiting for a duplicate check. Ask the registration desk.",
  cancelled: "This registration was cancelled.",
  merged: "This registration was merged into another. Search for the person by name.",
};

/** A QR token or a person picked by staff after checking ID. Nothing changes when the pass is revoked or the person isn't active. */
export const checkIn: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "check");
  const f = new Fields();
  const o = object(req.body, "", ["stationId", "token", "attendeeId"], f);
  const stationId = uuid(o.stationId, "stationId", f);
  const token = typeof o.token === "string" ? o.token.trim() : undefined;
  const attendeeId = o.attendeeId === undefined ? undefined : uuid(o.attendeeId, "attendeeId", f);
  if (!!token === !!attendeeId) f.add("token", "Scan a pass or choose a person, not both.");
  f.throwIfAny();
  const event = await loadEvent(scope);
  requireOpen(event, "gate", ctx.now());

  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    await station(scope, stationId!);
    let id = attendeeId;
    if (token) {
      const pass = await findPassHolder(scope, ctx, token);
      // Same answer for unknown and revoked tokens to anyone without the pass in hand.
      if (!pass) throw conflict("pass_unknown", "This QR isn’t a pass for this event.");
      if (pass.revoked_at) throw conflict("pass_revoked", "This QR was replaced by a newer pass. Ask for the latest one, or search by name.");
      id = pass.attendee_id;
    }
    const person = await one<{ id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number; status: string }>(
      scope.tx,
      "select id, first_name, last_name, suffix, batch_year, status from spct_private.attendees where id = $1",
      [id],
    );
    if (!person) throw notFound("That person isn’t registered for this event.");
    if (person.status !== "active") throw conflict(`attendee_${person.status}`, REFUSAL[person.status] ?? "This registration isn’t active.");

    const admission = await admit(scope, staff.staffId, person.id, stationId!, token ? "qr" : "manual", ctx.now());
    if (admission.outcome === "admitted") {
      await audit(scope, ctx, { staffId: staff.staffId, action: "attendance.admitted", targetType: "attendee", targetId: person.id, details: { stationId, method: token ? "qr" : "manual" } });
    }
    return {
      status: 200,
      body: result(
        { outcome: admission.outcome, attendee: { id: person.id, name: displayName(person), batch: person.batch_year }, arrivedAt: admission.arrivedAt, station: admission.station },
        { id: admission.attendanceId, status: admission.outcome },
      ),
    };
  });
};

/** Voids an arrival with a reason. The row stays; the person can be admitted again. */
export const undoCheckIn: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "undo");
  const why = reason(req.body);
  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    if (!isUuid(req.params.id)) throw notFound();
    const row = await one<{ id: string; attendee_id: string; void_at: string | null }>(
      scope.tx,
      "select id, attendee_id, void_at from spct_private.attendance where id = $1 for update",
      [req.params.id],
    );
    if (!row) throw notFound();
    if (row.void_at) throw conflict("already_void", "This arrival was already undone.");
    await scope.tx.query("update spct_private.attendance set void_at = $2, void_by = $3, reason = $4 where id = $1", [
      row.id, ctx.now().toISOString(), staff.staffId, why,
    ]);
    await audit(scope, ctx, { staffId: staff.staffId, action: "attendance.voided", targetType: "attendee", targetId: row.attendee_id, details: { attendanceId: row.id, reason: why } });
    return { status: 200, body: result({ voided: true }, { id: row.id, status: "void" }) };
  });
};

export const listAttendance: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "check", "undo", "reports", "dashboard");
  const pageSize = [10, 20, 50, 100].includes(Number(req.query.get("pageSize"))) ? Number(req.query.get("pageSize")) : 20;
  const page = Math.max(1, Number.parseInt(req.query.get("page") ?? "1", 10) || 1);
  const stationId = req.query.get("stationId");
  const params: unknown[] = [];
  let filter = "";
  if (stationId && isUuid(stationId)) {
    params.push(stationId);
    filter = "where h.station_id = $1";
  }
  const [{ total }] = await scope.tx.query<{ total: number }>(`select count(*)::int as total from spct_private.attendance h ${filter}`, params);
  const rows = await scope.tx.query<{
    id: string; attendee_id: string; first_name: string; last_name: string; suffix: string | null; batch_year: number;
    arrived_at: string; method: string; station: string; staff_name: string; void_at: string | null; reason: string | null;
  }>(
    `select h.id, h.attendee_id, a.first_name, a.last_name, a.suffix, a.batch_year, h.arrived_at, h.method, s.label as station,
            st.display_name as staff_name, h.void_at, h.reason
     from spct_private.attendance h
     join spct_private.attendees a on a.id = h.attendee_id
     join spct_private.stations s on s.id = h.station_id
     join spct_private.staff st on st.id = h.staff_id
     ${filter}
     order by h.arrived_at desc, h.id
     limit ${pageSize} offset ${(page - 1) * pageSize}`,
    params,
  );
  const items = rows.map((r) => ({
    id: r.id,
    attendeeId: r.attendee_id,
    name: displayName(r),
    batch: r.batch_year,
    arrivedAt: new Date(r.arrived_at).toISOString(),
    method: r.method,
    station: r.station,
    by: r.staff_name,
    voidedAt: r.void_at ? new Date(r.void_at).toISOString() : undefined,
    reason: r.reason ?? undefined,
  }));
  return { status: 200, body: { items, total, page, pageSize } };
};

/**
 * Someone who didn't register. Contact details are optional. With checkIn, the group, the person,
 * the pass and the arrival are one transaction, and the gate must be open; a likely duplicate is
 * registered for review and not admitted.
 */
export const walkIn: Handler = async (scope, ctx, req) => {
  const staff = await requireStaff(scope, ctx);
  requirePermission(staff, "check");
  const event = await loadEvent(scope);
  const f = new Fields();
  const o = object(req.body, "", ["name", "batch", "consentVersion", "email", "phone", "stationId", "checkIn"], f);
  const name = personName(o.name, "name", f);
  const batch = batchYear(o.batch, "batch", f, event.min_batch, event.max_batch);
  const consentVersion = text(o.consentVersion, "consentVersion", f, { required: true, max: 40, label: "the notice version" });
  const address = email(o.email, "email", f, false);
  const mobile = phone(o.phone, "phone", f, false);
  const stationId = uuid(o.stationId, "stationId", f);
  const andCheckIn = boolean(o.checkIn, "checkIn", f);
  f.throwIfAny();
  const now = ctx.now();
  if (andCheckIn) requireOpen(event, "gate", now);
  if (!isOpen(event, "walk", now)) throw conflict("walk_closed", "Walk-in registration isn’t open.");

  return once(scope, ctx, { method: "POST", path: req.path, actor: `staff:${staff.staffId}` }, req.body, async () => {
    await station(scope, stationId!);
    const { group, added } = await registerPeople(
      scope,
      ctx,
      { contact: { ...name, batch: batch!, email: address, phone: mobile }, attending: true, classmates: [], consentVersion: consentVersion!, updates: false },
      "walk_in",
      staff.staffId,
    );
    const person = added[0];
    let admission: Admission | undefined;
    if (andCheckIn && person.status === "active") {
      admission = await admit(scope, staff.staffId, person.id, stationId!, "walk_in", now);
      await audit(scope, ctx, { staffId: staff.staffId, action: "attendance.admitted", targetType: "attendee", targetId: person.id, details: { stationId, method: "walk_in" } });
    }
    return {
      status: 200,
      body: result(
        {
          reference: group.reference,
          attendeeId: person.id,
          status: person.status,
          admitted: !!admission,
          arrivedAt: admission?.arrivedAt,
          note: person.status === "review" ? "Someone with the same name and batch is already registered. Check them by name before admitting." : undefined,
        },
        { id: person.id, status: admission ? "admitted" : person.status },
      ),
    };
  });
};
