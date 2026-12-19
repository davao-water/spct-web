import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IOrderDetail } from "../../../models/data/spct/spct.merch.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import { useMerchDeskStore } from "../../../store/data/spct/merch.desk.store";
import { parsePesos, releaseParts } from "../../../utils/spct.merch.utils";
import OrderDrawer from "./OrderDrawer";

const merch = vi.hoisted(() => ({
  order: vi.fn(),
  products: vi.fn(),
  recordPayment: vi.fn(),
  release: vi.fn(),
  markReady: vi.fn(),
  cancelOrder: vi.fn(),
  reversePayment: vi.fn(),
  undoRelease: vi.fn(),
}));
const staff = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock("../../../services/data/spct/spct.merch.services", () => ({ SpctMerchServices: merch }));
vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: staff }));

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
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  act(() => useMerchDeskStore.getState().closeOrder());
  document.body.innerHTML = "";
});

const part = (allocationId: string, label: string, qty = 1, released = 0) => ({ allocationId, skuId: `sku-${allocationId}`, label, qty, released });

/** The kit's example: a ₱5,000 Complete bundle with a medium shirt, for one person. */
const unpaid = (): IOrderDetail => ({
  id: "o1",
  number: "M-0001",
  attendeeId: "a1",
  total: 500000,
  payment: "unpaid",
  pickup: null,
  ready: false,
  createdAt: "2027-05-16T01:00:00Z",
  version: 7,
  attendee: { id: "a1", name: "Ana Abellana", batch: 1998, status: "active", reference: "SPCT-AAAA-BBBB" },
  createdBy: "Cashier One",
  lines: [
    {
      id: "l1",
      label: "Complete bundle · M",
      quantity: 1,
      unitPrice: 500000,
      parts: [part("p-cap", "Embroidered cap"), part("p-shirt", "Cotton T-shirt · M"), part("p-umbrella", "Golf umbrella")],
    },
  ],
  payments: [],
  releases: [],
});

const readyToRelease = (): IOrderDetail => ({
  ...unpaid(),
  payment: "paid",
  pickup: "partial",
  ready: true,
  version: 11,
  lines: [
    {
      ...unpaid().lines[0],
      parts: [part("p-cap", "Embroidered cap", 1, 1), part("p-shirt", "Cotton T-shirt · M"), part("p-umbrella", "Golf umbrella")],
    },
    { id: "l2", label: "Sports tumbler", quantity: 2, unitPrice: 45000, parts: [part("p-tumbler", "Sports tumbler", 2)] },
  ],
  payments: [{ id: "pay1", amount: 500000, method: "cash", paidAt: "2027-05-16T01:05:00Z", receivedBy: "Cashier One" }],
  releases: [{ id: "r1", recipient: "Ana Abellana", releasedBy: "Releaser One", releasedAt: "2027-05-16T02:00:00Z", lines: [{ allocationId: "p-cap", label: "Embroidered cap", qty: 1 }] }],
});

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};

const render = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={queryClient}>
        <ConfigProvider theme={buildThemeConfig()}>
          <OrderDrawer />
        </ConfigProvider>
      </QueryClientProvider>,
    ),
  );
  act(() => useMerchDeskStore.getState().openOrder("o1"));
};

const buttons = (scope: ParentNode = document) => Array.from(scope.querySelectorAll<HTMLButtonElement>("button"));
const buttonIn = (selector: string, label: string) => {
  const scopes = Array.from(document.querySelectorAll(selector));
  return buttons(scopes[scopes.length - 1]).find((b) => b.textContent?.trim() === label);
};
const click = (el: HTMLElement | undefined) => {
  if (!el) throw new Error(`No such button. Screen: ${text().slice(0, 1500)}`);
  act(() => el.click());
};

const setInput = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

beforeEach(() => {
  vi.clearAllMocks();
  staff.profile.mockResolvedValue({
    name: "Rehearsal Admin",
    roles: ["super_administrator"],
    permissions: ["orders", "create", "pay", "reverse", "release", "return", "stock", "own", "all"],
    batches: [],
  });
  merch.products.mockResolvedValue({ salesOpen: true, methods: ["cash", "gcash", "bank"], products: [], lowStock: 5 });
});

describe("Order drawer", () => {
  it("records a payment with the order's version and exactly its total", async () => {
    merch.order.mockResolvedValue(unpaid());
    merch.recordPayment.mockResolvedValue({ data: { number: "M-0001", payment: "paid", paymentId: "pay1" } });
    render();
    await waitFor(() => !!buttonIn(".ant-drawer", "Record payment"));
    click(buttonIn(".ant-drawer", "Record payment"));
    await waitFor(() => text().includes("Confirm full payment received outside this portal."));
    await waitFor(() => !!document.querySelector(".ant-modal .ant-select-selection-item"));

    click(buttonIn(".ant-modal", "Record payment"));
    await waitFor(() => merch.recordPayment.mock.calls.length === 1);

    expect(merch.recordPayment).toHaveBeenCalledWith("o1", { method: "cash", amount: 500000 }, 7, expect.any(String));
  }, 30_000);

  it("reloads the order and says so when someone else acted first (412)", async () => {
    merch.order.mockResolvedValue(unpaid());
    merch.recordPayment.mockRejectedValue({ status: 412, code: "stale", message: "This record changed since you opened it." });
    render();
    await waitFor(() => !!buttonIn(".ant-drawer", "Record payment"));
    const loads = () => merch.order.mock.calls.length;
    click(buttonIn(".ant-drawer", "Record payment"));
    await waitFor(() => !!document.querySelector(".ant-modal .ant-select-selection-item"));
    const before = loads();
    click(buttonIn(".ant-modal", "Record payment"));

    await waitFor(() => text().includes("Someone else updated this order first"));
    await waitFor(() => loads() > before);
    expect(merch.recordPayment).toHaveBeenCalledTimes(1);
    expect(merch.recordPayment.mock.calls[0][2]).toBe(7);
  }, 30_000);

  it("hands over only what is left, one entry per part, to the named recipient", async () => {
    merch.order.mockResolvedValue(readyToRelease());
    merch.release.mockResolvedValue({ data: { number: "M-0001", pickup: "partial", releaseId: "r2" } });
    render();
    await waitFor(() => !!buttonIn(".ant-drawer", "Release items"));
    click(buttonIn(".ant-drawer", "Release items"));
    await waitFor(() => text().includes("Received by · buyer or authorized representative"));

    // The umbrella stays behind; the representative's name is typed in.
    setInput(document.querySelector<HTMLInputElement>('.ant-modal input[aria-label="Received by"]')!, "Jo Example (for Ana)");
    setInput(document.querySelector<HTMLInputElement>('.ant-modal input[aria-label="Golf umbrella to release"]')!, "0");
    expect(text()).toContain("Already handed over: Embroidered cap × 1");
    expect(text()).toContain("Sports tumbler · 2 remaining");

    click(buttonIn(".ant-modal", "Release items"));
    await waitFor(() => merch.release.mock.calls.length === 1);

    const [orderId, body, version] = merch.release.mock.calls[0];
    expect(orderId).toBe("o1");
    expect(version).toBe(11);
    expect(body.recipient).toBe("Jo Example (for Ana)");
    expect(body.parts).toEqual([
      { allocationId: "p-shirt", quantity: 1 },
      { allocationId: "p-tumbler", quantity: 2 },
    ]);
  }, 30_000);
});

describe("Merchandise helpers", () => {
  it("parses pesos to whole centavos without floating point", () => {
    expect(parsePesos("1,500.50")).toBe(150050);
    expect(parsePesos("₱5,000")).toBe(500000);
    expect(parsePesos("5000")).toBe(500000);
    expect(parsePesos("0.1")).toBe(10);
    expect(parsePesos("19.99")).toBe(1999);
    expect(parsePesos("1,234,567.89")).toBe(123456789);
    expect(parsePesos(" 350.5 ")).toBe(35050);
    expect(parsePesos("0")).toBe(0);
    for (const bad of ["", "abc", "1.234", "-5", "1e3", "12.3.4", null, undefined]) expect(parsePesos(bad)).toBeUndefined();
  });

  it("consolidates release parts and leaves out zeros", () => {
    expect(
      releaseParts([
        { allocationId: "a", quantity: 1 },
        { allocationId: "b", quantity: 0 },
        { allocationId: "a", quantity: 1 },
        { allocationId: "c", quantity: 2 },
      ]),
    ).toEqual([
      { allocationId: "a", quantity: 2 },
      { allocationId: "c", quantity: 2 },
    ]);
  });
});
