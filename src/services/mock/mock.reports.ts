/**
 * The mock's Reports and Exports, worked out from the same mock rows the
 * other staff screens change: registrants (mock.db.ts, mock.registrants.ts),
 * check-ins (mock.checkin.ts) and raffle draws (mock.raffle.ts). The same
 * figures as supabase/12_admin_reports.sql.
 */
import { PaymentMethodEnum } from "../../enums/payment.method.enum";
import type { IExportKind, IExportRequest, IReportRequest } from "../../models/data/report/report.request";
import type {
  IAttendanceReportResponse,
  IExportHistoryItem,
  IExportResponse,
  IPaymentReportResponse,
  IRaffleReportResponse,
  IRegistrationReportResponse,
} from "../../models/data/report/report.response";
import { checkInEntries } from "./mock.checkin";
import { events, priceOf, registrants, type IMockRegistrant } from "./mock.db";
import { guestsOf } from "./mock.public";
import { mockRaffleApi } from "./mock.raffle";
import { paymentStatusOf, registrationStatusOf } from "./mock.registrants";
import { mockResponse } from "./mock.utils";

const STAFF = "Maricel Dagohoy";
const TYPES = ["Alumni Only", "Alumni + Guest", "Alumni + Family"];

const manilaDate = (iso: string) => new Date(Date.parse(iso) + 8 * 3_600_000).toISOString().slice(0, 10);
const manilaHour = (iso: string) => new Date(Date.parse(iso) + 8 * 3_600_000).getUTCHours();

const inRange = (iso: string, { from, to }: IReportRequest) => {
  const day = manilaDate(iso);
  return (!from || day >= from) && (!to || day <= to);
};

/** Monday of the week, as date_trunc('week') gives it. */
const weekStart = (iso: string) => {
  const day = new Date(`${manilaDate(iso)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
};

const rowsOf = (eventId: string) => (eventId === events[0].id ? registrants : []);
const active = (r: IMockRegistrant) => registrationStatusOf(r) !== "cancelled";

const countBy = <K>(items: K[]) => {
  const counts = new Map<K, number>();
  items.forEach((k) => counts.set(k, (counts.get(k) ?? 0) + 1));
  return counts;
};

const registrations = (request: IReportRequest): IRegistrationReportResponse => {
  const rows = rowsOf(request.eventId).filter((r) => inRange(r.createdAt, request));
  const live = rows.filter(active);
  const weeks = countBy(live.map((r) => weekStart(r.createdAt)));
  const types = countBy(live.map((r) => r.type));
  const batches = countBy(live.map((r) => r.batch));
  return {
    registrations: live.length,
    confirmed: live.filter((r) => ["verified", "waived"].includes(paymentStatusOf(r))).length,
    cancelled: rows.length - live.length,
    duplicatesResolved: 0,
    perWeek: [...weeks].map(([start, count]) => ({ weekStart: start, count })).sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
    byType: TYPES.map((label) => ({ label, count: types.get(label) ?? 0 })),
    byBatch: [...batches].map(([batch, count]) => ({ batch, count })).sort((a, b) => b.count - a.count || b.batch - a.batch),
  };
};

const METHODS: { method: PaymentMethodEnum; label: string }[] = [
  { method: PaymentMethodEnum.GCash, label: "GCash" },
  { method: PaymentMethodEnum.Maya, label: "Maya" },
  { method: PaymentMethodEnum.Bank, label: "Bank deposit" },
  { method: PaymentMethodEnum.Cash, label: "Cash" },
];

const STATUS_LABELS: Record<string, string> = {
  verified: "Verified",
  pending_verification: "Pending",
  rejected: "Rejected",
  refund_pending: "Refund pending",
  refunded: "Refunded",
};

const payments = (request: IReportRequest): IPaymentReportResponse => {
  const rows = rowsOf(request.eventId).filter((r) => inRange(r.updatedAt, request));
  const byStatus = (status: string) => rows.filter((r) => paymentStatusOf(r) === status);
  const verified = byStatus("verified");
  const pending = byStatus("pending_verification");
  const amountOf = (r: IMockRegistrant) => r.proof?.amountPaid ?? r.amountPaid ?? priceOf(r);
  const sum = (list: IMockRegistrant[]) => list.reduce((n, r) => n + amountOf(r), 0);
  const collected = sum(verified);
  return {
    collected,
    pending: { count: pending.length, declared: sum(pending) },
    rejected: byStatus("rejected").length,
    averagePerRegistration: verified.length ? Math.round(collected / verified.length) : 0,
    byMethod: METHODS.map(({ method, label }) => ({
      method,
      label,
      amount: sum(verified.filter((r) => r.method === method)),
    })),
    byStatus: Object.entries(STATUS_LABELS)
      .map(([status, label]) => ({ status, label, list: byStatus(status) }))
      .filter((s) => s.list.length)
      .map(({ status, label, list }) => ({ status, label, count: list.length, amount: sum(list) })),
  };
};

const attendance = ({ eventId }: IReportRequest): IAttendanceReportResponse => {
  const event = events.find((e) => e.id === eventId);
  const entries = checkInEntries(eventId);
  const live = rowsOf(eventId).filter(active);
  const hours = countBy(entries.map((e) => manilaHour(e.at)));
  const perHour = [...hours].map(([hour, count]) => ({ hour, count })).sort((a, b) => a.hour - b.hour);
  const peak = [...perHour].sort((a, b) => b.count - a.count || a.hour - b.hour)[0];
  const gates = countBy(entries.map((e) => e.gate || "Desk"));
  return {
    eventDate: event?.startsAt ?? "",
    checkedIn: entries.filter((e) => e.attendee === "alumni").length,
    registered: live.length,
    guestsIn: entries.filter((e) => e.attendee === "guest").length,
    guestsRegistered: live.reduce((n, r) => n + guestsOf(r).length, 0),
    peak,
    overrides: entries.filter((e) => e.method === "override").length,
    perHour,
    byGate: [...gates].map(([gate, count]) => ({ gate, count })).sort((a, b) => b.count - a.count),
  };
};

const raffle = async ({ eventId }: IReportRequest): Promise<IRaffleReportResponse> => {
  const session = await mockRaffleApi.getSession(eventId);
  const operators = countBy(session.draws.flatMap((d) => (d.operator ? [d.operator] : [])));
  return {
    draws: session.draws.length,
    prizes: session.prizes.reduce((n, p) => n + p.quantity, 0),
    confirmed: session.draws.filter((d) => d.status === "confirmed").length,
    redrawn: session.draws.filter((d) => d.status === "redrawn").length,
    operatorName: [...operators].sort((a, b) => b[1] - a[1])[0]?.[0],
    rows: session.draws.map((d) => ({
      drawNo: d.drawNo,
      prize: d.prizeName,
      winner: d.winnerName,
      batch: d.batch,
      drawnAt: d.drawnAt,
      pool: d.poolSize,
      status: d.status,
      redrawReason: d.redrawReason ?? (d.replacesDrawNo ? `Replaced draw ${d.replacesDrawNo}` : undefined),
    })),
  };
};

// ─── Exports ─────────────────────────────────────────────────────────────────

const exportLog: { eventId: string; kind: IExportKind; at: string; by: string }[] = [];

const exportRows = async (eventId: string, kind: IExportKind): Promise<Omit<IExportResponse, "fileName">> => {
  const rows = rowsOf(eventId);
  switch (kind) {
    case "registrants":
      return {
        columns: ["Reference no.", "Name", "Batch", "Type", "Guests", "Amount", "Registration", "Payment", "Registered at"],
        rows: rows.map((r) => [r.referenceNo, r.fullName, r.batch, r.type, guestsOf(r).length, priceOf(r),
          registrationStatusOf(r), paymentStatusOf(r), r.createdAt]),
      };
    case "guests":
      return {
        columns: ["Guest", "Registered by", "Reference no.", "Batch"],
        rows: rows.filter(active).flatMap((r) => guestsOf(r).map((name) => [name, r.fullName, r.referenceNo, r.batch])),
      };
    case "payments":
      return {
        columns: ["Reference no.", "Registrant", "Method", "Amount", "Status"],
        rows: rows.map((r) => [r.referenceNo, r.fullName, r.method, r.proof?.amountPaid ?? priceOf(r),
          STATUS_LABELS[paymentStatusOf(r)] ?? paymentStatusOf(r)]),
      };
    case "attendance":
      return {
        columns: ["Checked in at", "Attendee", "Gate", "Method", "Override reason", "Staff"],
        rows: checkInEntries(eventId).map((e) => [e.at, e.attendee, e.gate || "Desk", e.method, e.reason ?? null, e.by]),
      };
    case "raffle_winners": {
      const report = await raffle({ eventId });
      return {
        columns: ["Draw", "Prize", "Winner", "Batch", "Drawn at", "Pool", "Status", "Redraw reason"],
        rows: report.rows.map((d) => [d.drawNo, d.prize, d.winner, d.batch ?? null, d.drawnAt, d.pool, d.status, d.redrawReason ?? null]),
      };
    }
    case "shirts_meals": {
      // Counts for suppliers: no names.
      const sizes = countBy(rows.filter(active).map((r) => r.profile?.shirtSize ?? "Not given"));
      const meals = countBy(rows.filter(active).map((r) => r.profile?.meal ?? "regular"));
      return {
        columns: ["Item", "Choice", "Count"],
        rows: [...[...sizes].map(([c, n]) => ["Shirt", c, n]), ...[...meals].map(([c, n]) => ["Meal", c, n])],
      };
    }
  }
};

export const mockReportsApi = {
  registrations: (request: IReportRequest) => mockResponse(registrations(request)),
  payments: (request: IReportRequest) => mockResponse(payments(request)),
  attendance: (request: IReportRequest) => mockResponse(attendance(request)),
  raffle: async (request: IReportRequest) => mockResponse(await raffle(request)),

  exportHistory: (eventId: string): Promise<IExportHistoryItem[]> => {
    const latest = new Map<IExportKind, IExportHistoryItem>();
    exportLog
      .filter((e) => e.eventId === eventId)
      .forEach((e) => latest.set(e.kind, { kind: e.kind, lastExportedAt: e.at, lastExportedBy: e.by }));
    return mockResponse([...latest.values()]);
  },

  runExport: async ({ eventId, kind }: IExportRequest): Promise<IExportResponse> => {
    const file = await exportRows(eventId, kind);
    exportLog.push({ eventId, kind, at: new Date().toISOString(), by: STAFF });
    return mockResponse({ ...file, fileName: `spct-${kind.replace(/_/g, "-")}-${manilaDate(new Date().toISOString())}.csv` });
  },
};
