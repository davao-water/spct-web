import { useState } from "react";
import { message } from "antd";
import type { Dayjs } from "dayjs";
import type { IExportKind } from "../../models/data/report/report.request";
import { downloadCsv } from "../../utils/csv.utils";
import { getApiErrorMessage } from "../../utils/error.utils";
import {
  formatClock,
  formatCount,
  formatLongDate,
  formatPeso,
  formatShortDate,
} from "../../utils/format.utils";
import {
  useAttendanceReport,
  useExportHistory,
  usePaymentReport,
  useRaffleReport,
  useRegistrationReport,
  useRunExport,
} from "../data/report/report.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import type { IBarDatum } from "../../components/report/ReportCharts";

export type IRange = [Dayjs, Dayjs] | null;

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

/** "5 PM", "5–6 PM". */
const hourLabel = (hour: number) => `${((hour + 11) % 12) + 1} ${hour < 12 ? "AM" : "PM"}`;
const hourSpan = (hour: number) => {
  const end = (hour + 1) % 24;
  const sameHalf = hour < 12 === end < 12 && end !== 0;
  return sameHalf ? `${((hour + 11) % 12) + 1}–${hourLabel(end)}` : `${hourLabel(hour)}–${hourLabel(end)}`;
};

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The date range filter and the event, shared by the dated reports. */
const useRangedRequest = () => {
  const { event, eventId } = useCurrentEventHook();
  const [range, setRange] = useState<IRange>(null);
  return {
    event,
    eventId,
    range,
    setRange,
    request: eventId
      ? { eventId, from: range?.[0].format("YYYY-MM-DD"), to: range?.[1].format("YYYY-MM-DD") }
      : null,
    rangeNote: range ? `${formatShortDate(range[0].toISOString())} – ${formatShortDate(range[1].toISOString())}` : "Whole event",
  };
};

const errorOf = (error: unknown, what: string) => (error ? getApiErrorMessage(error, `The ${what} report didn’t load.`) : undefined);

// ─── Registrations ───────────────────────────────────────────────────────────

export const useRegistrationReportHook = () => {
  const r = useRangedRequest();
  const report = useRegistrationReport(r.request);
  const d = report.data;

  const perWeek: IBarDatum[] = (d?.perWeek ?? []).map((w) => ({
    key: w.weekStart,
    label: formatShortDate(w.weekStart).replace(/ \d{4}$/, ""),
    value: w.count,
    tip: `Week of ${formatShortDate(w.weekStart)} · ${formatCount(w.count)} registrations`,
  }));

  return {
    ...r,
    report: d,
    isLoading: report.isLoading,
    error: errorOf(report.error, "registrations"),
    refetch: report.refetch,
    confirmedShare: d ? percent(d.confirmed, d.registrations) : "",
    perWeek,
    byType: (d?.byType ?? []).map((t) => ({ key: t.label, label: t.label, value: t.count, display: formatCount(t.count) })),
    exportCsv: () =>
      d &&
      downloadCsv(`spct-registrations-report-${slug(r.rangeNote)}.csv`, ["Section", "Item", "Count"], [
        ["Totals", "Registrations", d.registrations],
        ["Totals", "Confirmed", d.confirmed],
        ["Totals", "Cancelled", d.cancelled],
        ["Totals", "Duplicates resolved", d.duplicatesResolved],
        ...d.perWeek.map((w) => ["Week of", w.weekStart, w.count]),
        ...d.byType.map((t) => ["Registration type", t.label, t.count]),
        ...d.byBatch.map((b) => ["Batch", b.batch, b.count]),
      ]),
  };
};

// ─── Payments ────────────────────────────────────────────────────────────────

export const usePaymentReportHook = () => {
  const r = useRangedRequest();
  const report = usePaymentReport(r.request);
  const d = report.data;

  return {
    ...r,
    report: d,
    isLoading: report.isLoading,
    error: errorOf(report.error, "payments"),
    refetch: report.refetch,
    byMethod: (d?.byMethod ?? []).map((m) => ({ key: m.method, label: m.label, value: m.amount, display: formatPeso(m.amount) })),
    exportCsv: () =>
      d &&
      downloadCsv(`spct-payments-report-${slug(r.rangeNote)}.csv`, ["Section", "Item", "Count", "Amount"], [
        ["Totals", "Collected (verified)", null, d.collected],
        ["Totals", "Pending verification", d.pending.count, d.pending.declared],
        ["Totals", "Rejected", d.rejected, null],
        ["Totals", "Average per registration", null, d.averagePerRegistration],
        ...d.byMethod.map((m) => ["Method (verified)", m.label, null, m.amount]),
        ...d.byStatus.map((s) => ["Status", s.label, s.count, s.amount]),
      ]),
  };
};

// ─── Attendance ──────────────────────────────────────────────────────────────

export const useAttendanceReportHook = () => {
  const { eventId } = useCurrentEventHook();
  const report = useAttendanceReport(eventId ? { eventId } : null);
  const d = report.data;
  const checkedTotal = d ? d.byGate.reduce((n, g) => n + g.count, 0) : 0;

  return {
    report: d,
    subtitle: d ? `Event day · ${formatLongDate(d.eventDate).replace(/^\w+, /, "")}` : "",
    isLoading: report.isLoading,
    error: errorOf(report.error, "attendance"),
    refetch: report.refetch,
    checkedShare: d ? percent(d.checkedIn, d.registered) : "",
    peakLabel: d?.peak ? hourSpan(d.peak.hour) : "—",
    perHour: (d?.perHour ?? []).map((h) => ({
      key: String(h.hour),
      label: hourLabel(h.hour),
      value: h.count,
      tip: `${hourSpan(h.hour)} · ${formatCount(h.count)} check-ins`,
    })),
    gates: (d?.byGate ?? []).map((g) => ({ ...g, share: percent(g.count, checkedTotal) })),
    exportCsv: () =>
      d &&
      downloadCsv("spct-attendance-report.csv", ["Section", "Item", "Count"], [
        ["Totals", "Alumni checked in", d.checkedIn],
        ["Totals", "Registered", d.registered],
        ["Totals", "Guests checked in", d.guestsIn],
        ["Totals", "Guests registered", d.guestsRegistered],
        ["Totals", "Overrides", d.overrides],
        ...d.perHour.map((h) => ["Hour", hourSpan(h.hour), h.count]),
        ...d.byGate.map((g) => ["Gate", g.gate, g.count]),
      ]),
  };
};

// ─── Raffle ──────────────────────────────────────────────────────────────────

export const useRaffleReportHook = () => {
  const { eventId } = useCurrentEventHook();
  const report = useRaffleReport(eventId ? { eventId } : null);
  const d = report.data;

  return {
    report: d,
    isLoading: report.isLoading,
    error: errorOf(report.error, "raffle"),
    refetch: report.refetch,
    exportCsv: () =>
      d &&
      downloadCsv(
        "spct-raffle-report.csv",
        ["Draw", "Prize", "Winner", "Batch", "Time", "Pool", "Status", "Redraw reason"],
        d.rows.map((row) => [row.drawNo, row.prize, row.winner, row.batch, formatClock(row.drawnAt), row.pool, row.status, row.redrawReason]),
      ),
  };
};

// ─── Exports ─────────────────────────────────────────────────────────────────

export const EXPORTS: { kind: IExportKind; title: string; description: string }[] = [
  { kind: "registrants", title: "Registrants", description: "All registrations with status and payment" },
  { kind: "guests", title: "Guests", description: "Guests with relationship and meal" },
  { kind: "payments", title: "Payments", description: "Submissions, verification and amounts" },
  { kind: "attendance", title: "Attendance", description: "Check-ins with time, gate and staff" },
  { kind: "raffle_winners", title: "Raffle winners", description: "Draw history and confirmed winners" },
  { kind: "shirts_meals", title: "Shirt sizes and meals", description: "Counts for suppliers, no names" },
];

export const useExportsHook = () => {
  const { eventId } = useCurrentEventHook();
  const history = useExportHistory(eventId);
  const run = useRunExport();

  const lastOf = (kind: IExportKind) => {
    const item = history.data?.find((h) => h.kind === kind);
    if (!item?.lastExportedAt) return undefined;
    return `${formatShortDate(item.lastExportedAt)}${item.lastExportedBy ? ` · ${item.lastExportedBy}` : ""}`;
  };

  return {
    rows: EXPORTS.map((e) => ({ ...e, last: lastOf(e.kind) })),
    isLoading: history.isLoading,
    runningKind: run.isPending ? run.variables?.kind : undefined,
    runExport: (kind: IExportKind) =>
      eventId &&
      run.mutate(
        { eventId, kind },
        {
          onSuccess: (file) => {
            downloadCsv(file.fileName, file.columns, file.rows);
            message.success(`${formatCount(file.rows.length)} rows exported.`);
          },
          onError: (error) => message.error(getApiErrorMessage(error, "That export didn’t run. Try again.")),
        },
      ),
  };
};
