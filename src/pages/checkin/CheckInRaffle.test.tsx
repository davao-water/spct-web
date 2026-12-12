import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { buildThemeConfig } from "../../store/common/theme.store";
import Attendance from "./Attendance";
import LiveMonitor from "./LiveMonitor";
import DrawSession from "../raffle/DrawSession";
import Prizes from "../raffle/Prizes";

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
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  }
};

const buttonNamed = (name: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === name);

const render = (Page: ComponentType) => {
  const router = createMemoryRouter([{ path: "/", Component: Page }]);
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

describe("Check-In Station and Raffle Control screens", () => {
  it("shows the live monitor: counts, devices, latest and exceptions", async () => {
    render(LiveMonitor);
    await waitFor(() => text().includes("Latest check-ins") && text().includes("Gate A tablet") && text().includes("Gates open"));
    expect(text()).toContain("Overrides and manual check-ins");
  }, 30_000);

  it("lists attendance with a check-in per row", async () => {
    render(Attendance);
    await waitFor(() => text().includes("alumni checked in") && text().includes("By batch") && text().includes("Showing 1–20 of"));
    expect(buttonNamed("Undo")).toBeDefined();
  }, 30_000);

  it("runs a draw and confirms the winner", async () => {
    render(DrawSession);
    await waitFor(() => buttonNamed("Start draw") != null && !buttonNamed("Start draw")!.disabled);
    act(() => buttonNamed("Start draw")!.click());
    await waitFor(() => buttonNamed("Confirm winner") != null);
    expect(text()).toContain("awaiting confirmation");
    act(() => buttonNamed("Confirm winner")!.click());
    await waitFor(() => buttonNamed("Start draw") != null);
  }, 30_000);

  it("lists the prizes in draw order", async () => {
    render(Prizes);
    await waitFor(() => text().includes("Rice cooker") && text().includes("drawn in this order"));
    expect(text()).toContain("Grand prize");
  }, 30_000);
});
