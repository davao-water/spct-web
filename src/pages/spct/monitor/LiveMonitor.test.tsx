import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IMonitorSnapshot } from "../../../models/data/spct/spct.eventday.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import LiveMonitor from "./LiveMonitor";

const services = vi.hoisted(() => ({ monitor: vi.fn(), updateDisplay: vi.fn(), createPairing: vi.fn(), revokePairing: vi.fn() }));
const staff = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock("../../../services/data/spct/spct.eventday.services", () => ({ SpctEventDayServices: services }));
vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: staff }));
vi.mock("../../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: {
    eventHome: () =>
      Promise.resolve({ title: "74th Grand Alumni Homecoming", venue: "SPCT", slogan: "Usa'g gigikanan.", host: { batch: 2002, label: "DosMildos" }, batches: { min: 1948, max: 2027 } }),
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

const snapshot = (over: Partial<IMonitorSnapshot> = {}): IMonitorSnapshot => ({
  wallOpen: true,
  state: {
    scene: "program",
    hold: false,
    cycle: false,
    seconds: 15,
    changedAt: new Date().toISOString(),
    program: "Opening program",
    upNext: "",
    notice: "Welcome!",
    shareNames: false,
    drawId: null,
  },
  stats: { registered: 53, present: 22, percent: 42, batchesPresent: 17, topBatches: [{ year: 2002, n: 3 }] },
  arrivals: [{ name: null, batch: 1998, arrivedAt: new Date().toISOString() }],
  raffle: { code: "RF-001", prize: "Gift Certificate", sponsor: null, winners: [{ name: "Ana Abellana", batch: 2004 }] },
  sponsors: [],
  pairings: [],
  scenes: ["attendance", "batches", "program", "announcement", "raffle", "sponsors"],
  staleAfterSeconds: 60,
  serverTime: new Date().toISOString(),
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  staff.profile.mockResolvedValue({ name: "Operator", roles: ["content_manager"], permissions: ["monitor"], batches: [] });
});

const text = () => document.body.textContent ?? "";
const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};
const button = (label: string) => Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === label)!;

const render = () => {
  const router = createMemoryRouter([{ path: "/", Component: LiveMonitor }]);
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

const ready = async () => {
  render();
  await waitFor(() => text().includes("Audience preview") && !!button("Next") && !button("Next").disabled);
};

describe("Live event monitor", () => {
  it("previews what the audience sees and sends each control with the display's version", async () => {
    // A tiny server: each PATCH bumps the version, and the refetch after it returns the new state.
    let stored = { version: 4, data: snapshot({ state: { ...snapshot().state, scene: "raffle" } }) };
    services.monitor.mockImplementation(() => Promise.resolve(stored));
    services.updateDisplay.mockImplementation((body, version) => {
      if (version !== stored.version) return Promise.reject({ status: 412, code: "stale", message: "Changed" });
      stored = { version: version + 1, data: { ...stored.data, state: { ...stored.data.state, ...body } } };
      return Promise.resolve({ version: stored.version, data: stored.data.state });
    });
    await ready();

    // Names stay off the preview until the operator shares them; the committee list says "Petrean".
    expect(text()).toContain("Congratulations!");
    expect(text()).not.toContain("Ana Abellana");
    expect(text()).toContain("Petrean");
    expect(text()).toContain("Of 80 possible batches");
    expect(text()).toContain("Manual");

    act(() => button("Next").click());
    await waitFor(() => services.updateDisplay.mock.calls.length === 1);
    expect(services.updateDisplay).toHaveBeenLastCalledWith({ scene: "sponsors", cycle: false }, 4, expect.any(String));

    await waitFor(() => !button("Holding screen").disabled);
    act(() => button("Holding screen").click());
    await waitFor(() => services.updateDisplay.mock.calls.length === 2);
    expect(services.updateDisplay).toHaveBeenLastCalledWith({ hold: true, scene: "sponsors" }, 5, expect.any(String));
  }, 30_000);

  it("reloads and says so when someone else changed the display first", async () => {
    services.monitor.mockResolvedValue({ version: 2, data: snapshot() });
    services.updateDisplay.mockRejectedValue({ status: 412, code: "stale", message: "Changed" });
    await ready();
    const loads = services.monitor.mock.calls.length;

    act(() => button("Previous").click());
    await waitFor(() => text().includes("Someone else changed the display first"));
    expect(services.updateDisplay).toHaveBeenCalledWith({ scene: "batches", cycle: false }, 2, expect.any(String));
    await waitFor(() => services.monitor.mock.calls.length > loads);
  }, 30_000);

  it("turns pairing off when the display is switched off, and flags a stale screen", async () => {
    const seen = new Date(Date.now() - 5 * 60_000).toISOString();
    services.monitor.mockResolvedValue({
      version: 1,
      data: snapshot({
        wallOpen: false,
        pairings: [
          {
            id: "p1", label: "Stage LED", status: "active", createdAt: seen, createdBy: "Operator", codeExpiresAt: seen, grantHours: 12,
            pairedAt: seen, expiresAt: new Date(Date.now() + 3600_000).toISOString(), lastSeenAt: seen, stale: true,
          },
        ],
      }),
    });
    await ready();
    expect(text()).toContain("The venue display is switched off in event settings");
    expect(text()).toContain("The display is paused");
    expect(text()).toMatch(/Not refreshing since \d{1,2}:\d{2} [AP]M/);
    expect(text()).toContain("Stage LED hasn't refreshed since");
    const pair = Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === "Pair a screen" && b.type === "submit")!;
    expect(pair.disabled).toBe(true);
  }, 30_000);
});
