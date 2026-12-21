import { describe, expect, it } from "vitest";
import {
  allowedAreas, columnType, describeFilters, formatReportCell, readReportQuery, reportCellText, reportFilters, REPORT_AREAS, writeReportQuery,
} from "./spct.reports.utils";

describe("report cells", () => {
  it("read like the server's cellText: centavos as pesos, times in Manila, percentages", () => {
    expect(reportCellText(150050, "money")).toBe("1500.50");
    expect(reportCellText(0, "money")).toBe("0.00");
    expect(reportCellText(82.6, "pct")).toBe("82.6%");
    // 23:30 UTC on the 15th is 07:30 on the 16th in Manila.
    expect(reportCellText("2027-05-15T23:30:05.000Z", "time")).toBe("2027-05-16 07:30:05");
    expect(reportCellText("2027-05-16 15:00", "hour")).toBe("2027-05-16 15:00");
    expect(reportCellText(null, "money")).toBe("");
  });

  it("show money with the peso sign and centavos, counts grouped, and batch years plain", () => {
    expect(formatReportCell(150000, "money")).toBe("₱1,500.00");
    expect(formatReportCell(12550, "money")).toBe("₱125.50");
    expect(formatReportCell(-5000, "money")).toBe("-₱50.00");
    expect(formatReportCell(12345, "int")).toBe("12,345");
    expect(formatReportCell(2002, columnType("batch", "int"))).toBe("2002");
    expect(formatReportCell(null, "pct")).toBe("—");
    expect(formatReportCell("2027-05-16T07:00:00.000Z", "time")).toBe("2027-05-16 15:00:00");
  });
});

describe("the report address", () => {
  const all = REPORT_AREAS;

  it("lists the server's 30 reports once each", () => {
    const keys = all.flatMap((a) => a.reports.map((r) => r.key));
    expect(keys).toHaveLength(30);
    expect(new Set(keys).size).toBe(30);
  });

  it("keeps area, report and filters, and falls back to what the staff member may open", () => {
    const q = readReportQuery(new URLSearchParams("area=collections&report=daily-totals&from=2027-05-15&through=2027-05-16&batch=2002&page=2"), all)!;
    expect(q).toMatchObject({ area: "collections", report: "daily-totals", from: "2027-05-15", through: "2027-05-16", batch: 2002, page: 2, pageSize: 20 });
    expect(writeReportQuery(q).toString()).toBe("area=collections&report=daily-totals&from=2027-05-15&through=2027-05-16&batch=2002&page=2");

    // The report names its own area; an unknown report opens the area's first.
    expect(readReportQuery(new URLSearchParams("area=raffle&report=cashiers"), all)).toMatchObject({ area: "collections", report: "cashiers" });
    expect(readReportQuery(new URLSearchParams("area=raffle&report=nope"), all)).toMatchObject({ area: "raffle", report: "awards" });

    // Without `logs`, the activity log opens the first area instead.
    const noLogs = allowedAreas((p) => p === "reports");
    expect(noLogs.some((a) => a.key === "administration")).toBe(false);
    expect(readReportQuery(new URLSearchParams("report=activity-log"), noLogs)).toMatchObject({ area: "executive", report: "batch-participation" });
    expect(allowedAreas((p) => p === "logs")).toEqual([]);
  });

  it("drops filters the report doesn't take and puts days in order", () => {
    expect(readReportQuery(new URLSearchParams("report=stock-balances&from=2027-05-15&batch=2002"), all)).toMatchObject({ from: undefined, batch: undefined });
    expect(readReportQuery(new URLSearchParams("report=master-list&from=2027-05-16&through=2027-05-15"), all)).toMatchObject({ from: "2027-05-15", through: "2027-05-16" });
    expect(readReportQuery(new URLSearchParams("report=master-list&from=16 May"), all)?.from).toBeUndefined();
    const q = readReportQuery(new URLSearchParams("report=master-list&q=Pat%20&sort=name"), all)!;
    expect(q.q).toBe("Pat ");
    expect(reportFilters(q)).toEqual({ q: "Pat", sort: "name", direction: "asc" });
  });

  it("describes the filters as the export file does", () => {
    const meta = { basis: "Payment date", full: false, current: false, zone: "Asia/Manila" };
    expect(describeFilters(meta, { status: "GCash" })).toBe("Payment date · Start to now (Asia/Manila) / All batches / Status GCash");
    expect(describeFilters(meta, { from: "2027-05-15", through: "2027-05-16", batch: 2002, q: "ana" })).toBe(
      "Payment date · 2027-05-15 to 2027-05-16 (Asia/Manila) / Batch 2002 / Search “ana”",
    );
    expect(describeFilters({ ...meta, basis: "Current stock", full: true, current: true }, { batch: 2002 })).toBe("Current stock · Current / All batches");
  });
});
