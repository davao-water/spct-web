import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IDisplayFeed } from "../../models/data/spct/spct.eventday.response";
import VenueDisplay from "./VenueDisplay";

const services = vi.hoisted(() => ({ displayFeed: vi.fn(), pairDisplay: vi.fn() }));

vi.mock("../../services/data/spct/spct.eventday.services", () => ({ SpctEventDayServices: services }));
vi.mock("../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: {
    eventHome: () =>
      Promise.resolve({ title: "74th Grand Alumni Homecoming", venue: "Saint Peter's College of Toril", host: { batch: 2002, label: "DosMildos" } }),
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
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
  localStorage.clear();
});
beforeEach(() => vi.clearAllMocks());

const text = () => document.body.textContent ?? "";
const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1200)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};

const render = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={client}>
        <VenueDisplay />
      </QueryClientProvider>,
    ),
  );
};

const unpaired = { status: 401, code: "display_unpaired", message: "This screen isn't paired." };
const base = { title: "74th Grand Alumni Homecoming", slogan: "Managlahi man ang dalan, usa'g gigikanan.", zone: "Asia/Manila", expiresAt: "2027-05-16T12:00:00Z", refreshSeconds: 10 };
const live = (over: Partial<Extract<IDisplayFeed, { hold: false }>> = {}): IDisplayFeed => ({
  ...base,
  serverTime: new Date().toISOString(),
  open: true,
  hold: false,
  scene: "attendance",
  cycle: false,
  seconds: 15,
  changedAt: new Date().toISOString(),
  program: "",
  upNext: "",
  notice: "Have your QR pass ready.",
  scenes: ["attendance", "batches", "program", "announcement", "raffle", "sponsors"],
  stats: { registered: 53, present: 22, percent: 42, batchesPresent: 17, topBatches: [{ year: 2002, n: 3 }] },
  raffle: { code: "RF-001", prize: "Gift Certificate", sponsor: "Bayabas Bakeshop", winners: [{ name: null, batch: 2004 }] },
  sponsors: [],
  ...over,
});

const codeInput = () => document.querySelector<HTMLInputElement>('input[aria-label="Pairing code"]')!;
const typeCode = (value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(codeInput(), value);
    codeInput().dispatchEvent(new Event("input", { bubbles: true }));
  });
const submit = () => act(() => codeInput().form!.requestSubmit());

describe("Venue display", () => {
  it("pairs with a typed code and then shows only the projection", async () => {
    services.displayFeed.mockRejectedValueOnce(unpaired).mockResolvedValue(live());
    services.pairDisplay.mockRejectedValueOnce({ status: 409, code: "code_invalid", message: "x" }).mockResolvedValue({ label: "Stage LED", expiresAt: base.expiresAt });
    render();
    await waitFor(() => text().includes("Connect this screen"));
    expect(text()).not.toContain("disconnected");

    typeCode("abcd1234");
    expect(codeInput().value).toBe("ABCD-1234");
    submit();
    await waitFor(() => text().includes("That code didn't work. Ask the monitor operator for a new one."));

    submit();
    await waitFor(() => text().includes("Welcome home, Petreans!"));
    expect(services.pairDisplay).toHaveBeenLastCalledWith("ABCD-1234");
    expect(text()).toContain("Petreans checked in");
    expect(text()).toContain("42%");
    expect(text()).toContain("Have your QR pass ready.");
    expect(text()).not.toContain("Connection lost");
  }, 30_000);

  it("shows the raffle without names unless the feed carries them", async () => {
    services.displayFeed.mockResolvedValue(live({ scene: "raffle" }));
    render();
    await waitFor(() => text().includes("Latest raffle · RF-001"));
    expect(text()).toContain("Congratulations!");
    expect(text()).toContain("Batch 2004");
    expect(text()).toContain("Sponsored by Bayabas Bakeshop");
  }, 30_000);

  it("shows the holding screen with nothing else, and a paused screen when switched off", async () => {
    services.displayFeed.mockResolvedValue({ ...base, serverTime: new Date().toISOString(), open: true, hold: true });
    render();
    await waitFor(() => text().includes("Managlahi man ang dalan"));
    expect(text()).not.toContain("checked in");
    act(() => root?.unmount());

    services.displayFeed.mockResolvedValue({ ...base, serverTime: new Date().toISOString(), open: false });
    render();
    await waitFor(() => text().includes("The display is paused"));
  }, 30_000);

  it("says the pairing ended when a paired screen gets a 401", async () => {
    localStorage.setItem("spct-display-paired", "1");
    services.displayFeed.mockRejectedValue(unpaired);
    render();
    await waitFor(() => text().includes("This screen was disconnected or its pairing ended."));
    expect(localStorage.getItem("spct-display-paired")).toBeNull();
  }, 30_000);
});
