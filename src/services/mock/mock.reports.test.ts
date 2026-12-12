import { describe, expect, it } from "vitest";
import { toCsv } from "../../utils/csv.utils";
import { mockReportsApi } from "./mock.reports";

describe("mock reports", () => {
  it("adds up registrations by type and batch", async () => {
    const report = await mockReportsApi.registrations({ eventId: "1" });
    expect(report.registrations).toBeGreaterThan(0);
    expect(report.byType.reduce((n, t) => n + t.count, 0)).toBe(report.registrations);
    expect(report.byBatch.reduce((n, b) => n + b.count, 0)).toBe(report.registrations);
    expect(report.perWeek.reduce((n, w) => n + w.count, 0)).toBe(report.registrations);
  });

  it("counts only verified payments as collected", async () => {
    const report = await mockReportsApi.payments({ eventId: "1" });
    const verified = report.byStatus.find((s) => s.status === "verified");
    expect(report.collected).toBe(verified?.amount ?? 0);
    expect(report.byMethod.reduce((n, m) => n + m.amount, 0)).toBe(report.collected);
  });

  it("reports check-ins by hour and gate, and the raffle's draws", async () => {
    const attendance = await mockReportsApi.attendance({ eventId: "1" });
    const total = attendance.checkedIn + attendance.guestsIn;
    expect(attendance.perHour.reduce((n, h) => n + h.count, 0)).toBe(total);
    expect(attendance.byGate.reduce((n, g) => n + g.count, 0)).toBe(total);

    const raffle = await mockReportsApi.raffle({ eventId: "1" });
    expect(raffle.rows).toHaveLength(raffle.draws);
  });

  it("logs each export, and leaves names out of the supplier counts", async () => {
    const file = await mockReportsApi.runExport({ eventId: "1", kind: "shirts_meals" });
    expect(file.columns).toEqual(["Item", "Choice", "Count"]);
    const history = await mockReportsApi.exportHistory("1");
    expect(history.find((h) => h.kind === "shirts_meals")?.lastExportedBy).toBeTruthy();
  });
});

describe("toCsv", () => {
  it("quotes commas and quotes, and defuses formulas", () => {
    expect(toCsv(["A", "B"], [["x, y", 'say "hi"'], ["=1+1", -5]])).toBe('A,B\r\n"x, y","say ""hi"""\r\n\'=1+1,-5');
  });
});
