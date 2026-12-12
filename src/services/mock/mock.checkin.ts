/**
 * The mock's check-ins: who came in, when, at which gate and by whom, for the
 * alumni and their guests. The registrant rows stay in mock.db.ts; this
 * module keeps the gate details beside them, keyed by registrant id, and sets
 * a registrant's status to checked in (and back on undo) so the dashboard and
 * registrants table agree with the Check-In Station.
 */
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type {
  IAttendanceListRequest,
  ICheckInAttendeeRequest,
  ICheckInLookupRequest,
  ICheckInRequest,
  ICheckInUndoRequest,
  IGatesRequest,
} from "../../models/data/checkin/checkin.request";
import type {
  IAttendanceListResponse,
  IAttendanceRowResponse,
  ICheckInAttendeeResponse,
  ICheckInDeviceResponse,
  ICheckInExceptionResponse,
  ICheckInMethod,
  ICheckInMonitorResponse,
} from "../../models/data/checkin/checkin.response";
import { events, registrants, type IMockRegistrant } from "./mock.db";
import { guestsOf } from "./mock.public";
import { mockError, mockResponse } from "./mock.utils";

const MINUTE = 60_000;
/** Who the mock says is at the staff desk. */
const DESK_STAFF = "M. Dagohoy";
const DESK = "Desk";
const STAFF_AT: Record<string, string> = { "Gate A": "J. Cruz", "Gate B": "A. Lim", [DESK]: "A. Lim" };

interface IMockEntry {
  at: string;
  gate: string;
  by: string;
  method: ICheckInMethod;
  reason?: string;
}

/** An alumnus's check-in, and the status to go back to on undo. */
interface IMockAlumnusEntry extends IMockEntry {
  previous: RegistrantStatusEnum;
}

const alumni = new Map<number, IMockAlumnusEntry>();
const guests = new Map<string, IMockEntry>();

const guestId = (registrantId: number, index: number) => `${registrantId}-g${index + 1}`;

export const partyOf = (r: IMockRegistrant) =>
  guestsOf(r).map((name, index) => ({ id: guestId(r.id, index), name }));

const isLive = (eventId: string) => eventId === events[0].id;
const registrantsOf = (eventId: string) => (isLive(eventId) ? registrants : []);

/**
 * Seeded rows are checked in by status alone; give them gate details the
 * first time they are seen. Most seeded parties came in together; every
 * third alumnus came without their guests.
 */
const sync = () => {
  registrants.forEach((r) => {
    if (r.status !== RegistrantStatusEnum.CheckedIn) {
      alumni.delete(r.id);
      return;
    }
    if (alumni.has(r.id)) return;
    const gate = r.gate ?? DESK;
    const atDesk = gate === DESK;
    const entry: IMockEntry = {
      at: r.updatedAt,
      gate,
      by: STAFF_AT[gate] ?? DESK_STAFF,
      method: atDesk ? "manual_search" : "qr_scan",
      reason: atDesk ? (r.method === PaymentMethodEnum.Cash ? "Paid cash at the desk" : "Checked in at the staff desk") : undefined,
    };
    alumni.set(r.id, { ...entry, previous: RegistrantStatusEnum.Verified });
    if (r.id % 3 !== 0) partyOf(r).forEach((g) => guests.set(g.id, { ...entry, method: "qr_scan", reason: undefined }));
  });
};

const paymentVerified = (r: IMockRegistrant) => {
  if (r.status === RegistrantStatusEnum.Verified) return true;
  if (r.status === RegistrantStatusEnum.CheckedIn) return alumni.get(r.id)?.previous === RegistrantStatusEnum.Verified;
  return false;
};

const findRegistrant = (eventId: string, registrantId: string) =>
  registrantsOf(eventId).find((r) => String(r.id) === registrantId);

const toAttendee = (r: IMockRegistrant): ICheckInAttendeeResponse => {
  const entry = alumni.get(r.id);
  return {
    registrantId: String(r.id),
    referenceNo: r.referenceNo,
    fullName: r.fullName,
    batch: r.batch,
    registration: r.status === RegistrantStatusEnum.Verified || r.status === RegistrantStatusEnum.CheckedIn ? "confirmed" : "pending",
    paymentVerified: paymentVerified(r),
    checkedInAt: entry?.at,
    gate: entry?.gate,
    by: entry?.by,
    guests: partyOf(r).map((g) => ({ ...g, checkedInAt: guests.get(g.id)?.at })),
  };
};

const guestsInOf = (r: IMockRegistrant) => partyOf(r).filter((g) => guests.has(g.id)).length;

const toRow = (r: IMockRegistrant): IAttendanceRowResponse => {
  const entry = alumni.get(r.id);
  return {
    registrantId: String(r.id),
    referenceNo: r.referenceNo,
    fullName: r.fullName,
    batch: r.batch,
    guestsIn: guestsInOf(r),
    guestsTotal: partyOf(r).length,
    paymentVerified: paymentVerified(r),
    checkedInAt: entry?.at,
    gate: entry?.gate,
    by: entry?.by,
    method: entry?.method,
  };
};

const DEVICES: (Omit<ICheckInDeviceResponse, "checkIns" | "lastSeenAt"> & { gate: string; seenAgo: number; share: number })[] = [
  { id: "1", name: "Gate A tablet", gate: "Gate A", staffName: "J. Cruz", staffRole: "Check-In Staff", status: "online", unsynced: 0, seenAgo: 1, share: 0.94 },
  { id: "2", name: "Gate B tablet", gate: "Gate B", staffName: "A. Lim", staffRole: "Registration Staff", status: "online", unsynced: 0, seenAgo: 2, share: 1 },
  { id: "3", name: "Gate A tablet 2", gate: "Gate A", staffName: "J. Cruz", staffRole: "Check-In Staff", status: "offline", unsynced: 3, seenAgo: 22, share: 0.06 },
];

export interface ICheckedInPerson {
  /** The registrant id for an alumnus, the guest id for a guest. */
  key: string;
  registrantId: number;
  guestId?: string;
  name: string;
  guestOf?: string;
  batch: number;
  referenceNo: string;
  paymentVerified: boolean;
}

/** Everyone checked in for an event, alumni and guests, for the raffle's pool. */
export const checkedInPeople = (eventId: string) => {
  sync();
  return registrantsOf(eventId).flatMap((r): ICheckedInPerson[] => {
    if (!alumni.has(r.id)) return [];
    const verified = paymentVerified(r);
    const base = { registrantId: r.id, batch: r.batch, referenceNo: r.referenceNo, paymentVerified: verified };
    return [
      { ...base, key: String(r.id), name: r.fullName },
      ...partyOf(r)
        .filter((g) => guests.has(g.id))
        .map((g) => ({ ...base, key: g.id, guestId: g.id, name: g.name, guestOf: r.fullName })),
    ];
  });
};

/** Every check-in for an event, alumni and guests, for the attendance report. */
export const checkInEntries = (eventId: string) => {
  sync();
  return registrantsOf(eventId).flatMap((r) => {
    const alumnus = alumni.get(r.id);
    if (!alumnus) return [];
    return [
      { ...alumnus, attendee: "alumni" as const },
      ...partyOf(r).flatMap((g) => {
        const entry = guests.get(g.id);
        return entry ? [{ ...entry, attendee: "guest" as const }] : [];
      }),
    ];
  });
};

/** Raffle draws a person still holds block undoing their check-in. */
let hasLiveWin: (registrantId: number, guestId?: string) => boolean = () => false;
export const setWinCheck = (check: typeof hasLiveWin) => {
  hasLiveWin = check;
};

const matches = (r: IMockRegistrant, query: string) =>
  r.fullName.toLowerCase().includes(query) || r.referenceNo.toLowerCase().includes(query) || String(r.batch) === query;

export const mockCheckInApi = {
  getMonitor: (eventId: string) => {
    sync();
    const list = registrantsOf(eventId);
    const inside = list.filter((r) => alumni.has(r.id));
    const byGate = new Map<string, number>();
    inside.forEach((r) => {
      const gate = alumni.get(r.id)!.gate;
      byGate.set(gate, (byGate.get(gate) ?? 0) + 1 + guestsInOf(r));
    });
    const now = Date.now();

    const exceptions: ICheckInExceptionResponse[] = inside.flatMap((r) => {
      const entry = alumni.get(r.id)!;
      const own = entry.method === "qr_scan" ? [] : [{ id: String(r.id), name: r.fullName, entry }];
      const party = partyOf(r)
        .map((g) => ({ id: g.id, name: g.name, guestOf: r.fullName, entry: guests.get(g.id) }))
        .filter((g): g is typeof g & { entry: IMockEntry } => g.entry != null && g.entry.method !== "qr_scan");
      return [...own, ...party].map(({ entry: e, ...who }) => ({
        ...who,
        method: e.method as ICheckInExceptionResponse["method"],
        reason: e.reason ?? "",
        by: e.by,
        checkedInAt: e.at,
      }));
    });

    const monitor: ICheckInMonitorResponse = {
      gatesOpen: events.find((e) => e.id === eventId)?.gatesOpen ?? false,
      alumni: { checkedIn: inside.length, expected: list.length },
      guests: {
        checkedIn: inside.reduce((n, r) => n + guestsInOf(r), 0),
        expected: list.reduce((n, r) => n + partyOf(r).length, 0),
      },
      devices: isLive(eventId)
        ? DEVICES.map(({ gate, seenAgo, share, ...device }) => ({
            ...device,
            checkIns: Math.round((byGate.get(gate) ?? 0) * share),
            lastSeenAt: new Date(now - seenAgo * MINUTE).toISOString(),
          }))
        : [],
      latest: inside
        .map((r) => ({ r, entry: alumni.get(r.id)! }))
        .sort((a, b) => Date.parse(b.entry.at) - Date.parse(a.entry.at))
        .slice(0, 6)
        .map(({ r, entry }) => ({
          registrantId: String(r.id),
          fullName: r.fullName,
          batch: r.batch,
          gate: entry.gate,
          checkedInAt: entry.at,
          guestsIn: guestsInOf(r),
        })),
      exceptions: exceptions.sort((a, b) => Date.parse(b.checkedInAt) - Date.parse(a.checkedInAt)).slice(0, 5),
      syncedAt: new Date(now).toISOString(),
    };
    return mockResponse(monitor);
  },

  getAttendance: (request: IAttendanceListRequest) => {
    sync();
    const list = registrantsOf(request.eventId);
    const query = request.search?.trim().toLowerCase();
    const rows = list
      .filter((r) => {
        const entry = alumni.get(r.id);
        if (request.status === "checked_in" && !entry) return false;
        if (request.status === "not_checked_in" && entry) return false;
        if (request.gate && entry?.gate !== request.gate) return false;
        if (request.batch && r.batch !== request.batch) return false;
        return !query || matches(r, query);
      })
      .sort((a, b) => {
        const at = (r: IMockRegistrant) => Date.parse(alumni.get(r.id)?.at ?? "") || 0;
        return at(b) - at(a) || a.fullName.localeCompare(b.fullName);
      });

    const byBatch = new Map<number, { registered: number; checkedIn: number }>();
    list.forEach((r) => {
      const row = byBatch.get(r.batch) ?? { registered: 0, checkedIn: 0 };
      row.registered += 1;
      if (alumni.has(r.id)) row.checkedIn += 1;
      byBatch.set(r.batch, row);
    });

    const start = (request.page - 1) * request.pageSize;
    const response: IAttendanceListResponse = {
      items: rows.slice(start, start + request.pageSize).map(toRow),
      total: rows.length,
      page: request.page,
      pageSize: request.pageSize,
      alumni: { checkedIn: list.filter((r) => alumni.has(r.id)).length, expected: list.length },
      gates: [...new Set([...alumni.values()].map((e) => e.gate))].sort(),
      batches: [...byBatch.entries()].map(([batch, counts]) => ({ batch, ...counts })).sort((a, b) => b.batch - a.batch),
    };
    return mockResponse(response);
  },

  lookup: ({ eventId, query }: ICheckInLookupRequest) => {
    sync();
    const wanted = query.trim().toLowerCase();
    if (wanted.length < 2) return mockResponse<ICheckInAttendeeResponse[]>([]);
    const list = registrantsOf(eventId);
    const exact = list.find((r) => r.referenceNo.toLowerCase() === wanted);
    const found = exact ? [exact] : list.filter((r) => matches(r, wanted)).slice(0, 8);
    return mockResponse(found.map(toAttendee));
  },

  getAttendee: ({ eventId, registrantId }: ICheckInAttendeeRequest) => {
    sync();
    const r = findRegistrant(eventId, registrantId);
    return r ? mockResponse(toAttendee(r)) : mockError(404, "That registration no longer exists.");
  },

  checkIn: ({ eventId, registrantId, guestIds, byCode, reason }: ICheckInRequest) => {
    sync();
    const event = events.find((e) => e.id === eventId);
    const r = findRegistrant(eventId, registrantId);
    if (!r) return mockError(404, "That registration no longer exists.");
    if (!event?.gatesOpen) return mockError(409, "The gates are closed. Open them to check people in.");
    const verified = paymentVerified(r);
    const why = reason?.trim();
    if (!verified && !alumni.has(r.id) && !why)
      return mockError(422, "The payment isn’t verified. Give a reason to let them in anyway.");
    const party = partyOf(r);
    if (guestIds.some((id) => !party.some((g) => g.id === id))) return mockError(422, "That guest isn’t on this registration.");

    const at = new Date().toISOString();
    const method: ICheckInMethod = !verified ? "override" : byCode ? "qr_scan" : "manual_search";
    const entry: IMockEntry = {
      at,
      gate: DESK,
      by: DESK_STAFF,
      method,
      reason: method === "qr_scan" ? undefined : why || "Checked in at the staff desk",
    };
    if (!alumni.has(r.id)) {
      alumni.set(r.id, { ...entry, previous: r.status });
      r.status = RegistrantStatusEnum.CheckedIn;
      r.gate = DESK;
      r.updatedAt = at;
    }
    guestIds.forEach((id) => {
      if (!guests.has(id)) guests.set(id, { ...entry, method: method === "qr_scan" ? "qr_scan" : "manual_search" });
    });
    return mockResponse(toAttendee(r));
  },

  undo: ({ registrantId, guestId }: ICheckInUndoRequest) => {
    sync();
    const r = registrants.find((x) => String(x.id) === registrantId);
    const entry = r && alumni.get(r.id);
    if (!r || !entry) return mockError(404, "They aren’t checked in.");
    const party = partyOf(r);
    if (guestId) {
      const guest = party.find((g) => g.id === guestId);
      if (!guest || !guests.has(guestId)) return mockError(404, "That guest isn’t checked in.");
      if (hasLiveWin(r.id, guestId)) return mockError(409, `${guest.name} has won a raffle prize. Undo the draw first.`);
      guests.delete(guestId);
      return mockResponse(toAttendee(r));
    }
    if (hasLiveWin(r.id) || party.some((g) => guests.has(g.id) && hasLiveWin(r.id, g.id)))
      return mockError(409, "Someone in this party has won a raffle prize. Undo the draw first.");
    party.forEach((g) => guests.delete(g.id));
    alumni.delete(r.id);
    r.status = entry.previous;
    r.gate = undefined;
    r.updatedAt = new Date().toISOString();
    return mockResponse(toAttendee(r));
  },

  setGates: ({ eventId, open }: IGatesRequest) => {
    const event = events.find((e) => e.id === eventId);
    if (!event) return mockError(404, "That event no longer exists.");
    event.gatesOpen = open;
    return mockResponse(null);
  },
};
