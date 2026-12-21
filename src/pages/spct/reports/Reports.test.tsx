import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IReportPage } from "../../../models/data/spct/spct.reports.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import Reports from "./Reports";

const services = vi.hoisted(() => ({ report: vi.fn(), requestExport: vi.fn(), exportStatus: vi.fn(), exportFile: vi.fn() }));
const staff = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock("../../../services/data/spct/spct.reports.services", () => ({ SpctReportsServices: services }));
vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: staff }));
vi.mock("../../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: {
    eventHome: () =>
      Promise.resolve({ title: "74th Grand Alumni Homecoming", venue: "SPCT", slogan: "", host: { batch: 2002, label: "DosMildos" }, batches: { min: 1948, max: 2027 } }),
    batchTotals: () => Promise.resolve([]),
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
  // jsdom has no pseudo-element styles; antd's table asks for the scrollbar's.
  const computed = window.getComputedStyle.bind(window);
  window.getComputedStyle = (elt: Element) => computed(elt);
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const page = (): IReportPage => ({
  items: [
    { id: "p1", order: "ORD-0001", batch: 2002, paid: "2027-05-16T07:05:00.000Z", cashier: "Ana Cruz", method: "Cash", reference: "—", amount: 150050 },
  ],
  total: 1,
  page: 1,
  pageSize: 20,
  report: {
    key: "payment-register",
    area: "collections",
    areaTitle: "Collections",
    title: "Payment register",
    basis: "Payment date",
    note: "Payments that stand.",
    full: false,
    current: false,
    columns: [
      { key: "order", label: "Order", type: "text" },
      { key: "batch", label: "Batch", type: "int" },
      { key: "paid", label: "Payment time", type: "time" },
      { key: "cashier", label: "Cashier", type: "text" },
      { key: "method", label: "Method", type: "text" },
      { key: "reference", label: "Reference", type: "text" },
      { key: "amount", label: "Amount (PHP)", type: "money" },
    ],
    totals: { amount: 150050 },
    tags: ["Cash", "GCash"],
    filters: {},
    zone: "Asia/Manila",
    cards: [{ label: "Net collected", value: 150050, type: "money", report: "payment-register", hint: "Payments that stand" }],
    charts: [],
  },
});

const text = () => document.body.textContent ?? "";
const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};
const button = (label: string) => Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === label);

const render = (entry: string) => {
  const router = createMemoryRouter([{ path: "/", Component: Reports }], { initialEntries: [entry] });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={client}>
        <ConfigProvider theme={buildThemeConfig()}>
          <RouterProvider router={router} />
        </ConfigProvider>
      </QueryClientProvider>,
    ),
  );
};

let saved: { name: string; blob: Blob }[] = [];
// jsdom's Blob has no text(); read the bytes, keeping a BOM (readAsText would drop it).
const readBlob = (b: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(new TextDecoder("utf-8", { ignoreBOM: true }).decode(r.result as ArrayBuffer));
    r.readAsArrayBuffer(b);
  });

beforeEach(() => {
  vi.clearAllMocks();
  saved = [];
  staff.profile.mockResolvedValue({ name: "Ana Admin", roles: ["auditor"], permissions: ["reports"], batches: [] });
  services.report.mockImplementation(() => Promise.resolve(page()));
  let lastBlob: Blob | undefined;
  URL.createObjectURL = vi.fn((b: Blob) => {
    lastBlob = b;
    return "blob:report";
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    saved.push({ name: this.download, blob: lastBlob! });
  });
});

describe("Reports", () => {
  it("shows a linked report with its filters, then exports it: waits for the file and downloads it with the server's filename", async () => {
    services.requestExport.mockResolvedValue({ id: "e1", status: "queued" });
    let polls = 0;
    services.exportStatus.mockImplementation(() =>
      Promise.resolve(
        ++polls < 2
          ? { id: "e1", status: "queued", report: "payment-register", requestedAt: new Date().toISOString() }
          : {
              id: "e1", status: "ready", report: "payment-register", rows: 1, filename: "SPCT-Collections-Payment-register-2027-05-16.csv",
              requestedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
            },
      ),
    );
    services.exportFile.mockResolvedValue({ filename: "SPCT-Collections-Payment-register-2027-05-16.csv", contentType: "text/csv; charset=utf-8", content: '"Order"\r\n' });

    render("/?area=collections&report=payment-register&status=Cash&from=2027-05-16&through=2027-05-16");
    await waitFor(() => text().includes("ORD-0001"));

    // The address is the state: the server got the linked filters, with the table's paging.
    expect(services.report).toHaveBeenCalledWith("payment-register", expect.objectContaining({ status: "Cash", from: "2027-05-16", through: "2027-05-16", page: 1, pageSize: 20, summary: 0 }));
    // Without `logs`, no administration area.
    expect(button("Collections")).toBeTruthy();
    expect(button("Administration")).toBeUndefined();
    // Money with centavos, the time in Manila, the batch as a year, and the total over every row.
    expect(text()).toContain("₱1,500.50");
    expect(text()).toContain("2027-05-16 15:05:00");
    expect(text()).toContain("2002");
    expect(text()).toContain("Total · 1 row");

    act(() => button("Export CSV")!.click());
    await waitFor(() => services.requestExport.mock.calls.length === 1);
    expect(services.requestExport).toHaveBeenCalledWith("payment-register", { status: "Cash", from: "2027-05-16", through: "2027-05-16" }, expect.any(String));
    await waitFor(() => text().includes("Preparing the CSV of Collections · Payment register"));

    await waitFor(() => saved.length === 1, 10_000);
    expect(services.exportFile).toHaveBeenCalledWith("e1");
    expect(saved[0].name).toBe("SPCT-Collections-Payment-register-2027-05-16.csv");
    expect(await readBlob(saved[0].blob)).toBe('\uFEFF"Order"\r\n');
    await waitFor(() => text().includes("Downloaded SPCT-Collections-Payment-register-2027-05-16.csv"));
    expect(text()).toContain("for 15 minutes");
    // Polling stopped once the file was ready.
    const settled = polls;
    await act(() => new Promise((resolve) => setTimeout(resolve, 1800)));
    expect(polls).toBe(settled);
  }, 30_000);

  it("says plainly when no file was made", async () => {
    services.requestExport.mockResolvedValue({ id: "e2", status: "queued" });
    services.exportStatus.mockResolvedValue({
      id: "e2", status: "refused", report: "payment-register", error: "Access was removed before the file was made.", requestedAt: new Date().toISOString(),
    });
    render("/?report=payment-register");
    await waitFor(() => text().includes("ORD-0001"));
    act(() => button("Export CSV")!.click());
    await waitFor(() => text().includes("Access was removed before the file was made."));
    expect(text()).toContain("No file for Collections · Payment register");
    expect(services.exportFile).not.toHaveBeenCalled();
  }, 30_000);
});
