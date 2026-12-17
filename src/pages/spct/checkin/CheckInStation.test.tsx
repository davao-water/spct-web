import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { buildThemeConfig } from "../../../store/common/theme.store";
import { useStationStore } from "../../../store/data/spct/station.store";
import CheckInStation from "./CheckInStation";

const services = vi.hoisted(() => ({
  profile: vi.fn(),
  stations: vi.fn(),
  checkIn: vi.fn(),
  attendees: vi.fn(),
  walkIn: vi.fn(),
}));

vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: services }));
vi.mock("../../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: { eventHome: () => new Promise(() => {}), batchTotals: () => Promise.resolve([]) },
}));

// React needs this to accept act() outside a test renderer.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom lacks these; Ant Design's responsive bits ask for them.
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

beforeEach(() => {
  vi.clearAllMocks();
  services.profile.mockResolvedValue({ name: "Gate Staff", roles: ["attendance"], permissions: ["check"], batches: [] });
  services.stations.mockResolvedValue([{ id: "s1", label: "Main entrance", status: "Ready", lead: null }]);
  useStationStore.getState().setStationId("s1");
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
  const router = createMemoryRouter([{ path: "/", Component: CheckInStation }]);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={queryClient}>
        <ConfigProvider theme={buildThemeConfig()}>
          <RouterProvider router={router} />
        </ConfigProvider>
      </QueryClientProvider>,
    ),
  );
};

const scanInput = () => document.querySelector<HTMLInputElement>('input[aria-label="Pass QR code"]');

/** What a keyboard-wedge scanner does: the characters, then Enter. */
const scan = (token: string) =>
  act(() => {
    const input = scanInput()!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, token);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    for (const type of ["keydown", "keyup"]) {
      input.dispatchEvent(new KeyboardEvent(type, { key: "Enter", code: "Enter", keyCode: 13, bubbles: true }));
    }
  });

const ready = async () => {
  render();
  await waitFor(() => !!scanInput() && !scanInput()!.disabled && text().includes("This desk: Main entrance"));
};

describe("Check-in station", () => {
  it("shows an admission and keeps the scanner ready", async () => {
    services.checkIn.mockResolvedValue({
      data: { outcome: "admitted", attendee: { id: "a1", name: "Ana Abellana", batch: 1998 }, arrivedAt: "2027-05-16T07:12:00Z", station: "Main entrance" },
    });
    await ready();
    await scan("token-1");
    await waitFor(() => text().includes("Admitted"));

    expect(services.checkIn).toHaveBeenCalledWith({ stationId: "s1", token: "token-1" }, expect.any(String));
    expect(text()).toContain("Ana Abellana");
    expect(text()).toContain("Batch 1998");
    expect(scanInput()!.value).toBe("");
    expect(document.activeElement).toBe(scanInput());
  }, 30_000);

  it("shows the original arrival when they were already checked in", async () => {
    services.checkIn.mockResolvedValue({
      data: { outcome: "already", attendee: { id: "a1", name: "Ana Abellana", batch: 1998 }, arrivedAt: "2027-05-16T07:12:00Z", station: "Gate 2" },
    });
    await ready();
    await scan("token-1");
    await waitFor(() => text().includes("Already checked in at"));

    expect(text()).toMatch(/Already checked in at \d{1,2}:12 [AP]M, Gate 2/);
    expect(text()).not.toContain("Admitted");
  }, 30_000);

  it("shows why a pass was refused, and a fresh key for the next scan", async () => {
    services.checkIn.mockRejectedValue({
      status: 409,
      code: "pass_revoked",
      message: "This QR was replaced by a newer pass. Ask for the latest one, or search by name.",
    });
    await ready();
    await scan("old-token");
    await waitFor(() => text().includes("Not admitted"));
    expect(text()).toContain("This QR was replaced by a newer pass");

    await scan("old-token");
    await waitFor(() => services.checkIn.mock.calls.length === 2);
    // A definite refusal: the retry is a new write, not a replay of the first.
    expect(services.checkIn.mock.calls[1][1]).not.toBe(services.checkIn.mock.calls[0][1]);
  }, 30_000);

  it("keeps the same key when a scan's outcome is unknown", async () => {
    services.checkIn
      .mockRejectedValueOnce({ status: 0, code: "network", message: "You seem to be offline." })
      .mockResolvedValueOnce({
        data: { outcome: "admitted", attendee: { id: "a1", name: "Ana Abellana", batch: 1998 }, arrivedAt: "2027-05-16T07:12:00Z", station: "Main entrance" },
      });
    await ready();
    await scan("token-1");
    await waitFor(() => text().includes("You seem to be offline."));
    await scan("token-1");
    await waitFor(() => text().includes("Admitted"));
    expect(services.checkIn.mock.calls[1][1]).toBe(services.checkIn.mock.calls[0][1]);
  }, 30_000);
});
