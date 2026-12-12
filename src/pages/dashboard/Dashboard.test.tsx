import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import ProtectedLayout from "../../layouts/ProtectedLayout";
import { protectedViewsRoutes } from "../../routes/protected.view.routes";
import { buildThemeConfig } from "../../store/common/theme.store";
import { addCrumbsToRoutes, buildFullPaths } from "../../utils/route.utils";
import { mockApi } from "../../services/mock/mock.db";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";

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
  Object.defineProperty(window, "innerWidth", { value: 1600, configurable: true });
});

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const waitFor = async (check: () => boolean, timeoutMs = 6000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs)
      throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  }
};

const text = () => document.body.textContent ?? "";

const buttonNamed = (name: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.includes(name));

describe("mock API", () => {
  it("keeps the dashboard figures consistent with the registrants", async () => {
    const summary = await mockApi.dashboard.getSummary({ eventId: "1" });
    const list = await mockApi.registrants.getAll({ eventId: "1", page: 1, pageSize: 8 });
    expect(summary.registrations.total).toBe(list.counts.all);
    expect(summary.payments.confirmed).toBe(
      list.counts[RegistrantStatusEnum.Verified] + list.counts[RegistrantStatusEnum.CheckedIn],
    );
    expect(list.items).toHaveLength(8);
  });

  it("refuses a rejection without a note", async () => {
    const queue = await mockApi.payments.getQueue({ eventId: "1" });
    await expect(
      mockApi.payments.review({ proofId: queue.items[0].id, decision: "reject" }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("returns nothing for an event without registrants", async () => {
    const list = await mockApi.registrants.getAll({ eventId: "2", page: 1, pageSize: 8 });
    expect(list.total).toBe(0);
  });
});

describe("Dashboard", () => {
  it("renders the shell and approves a payment from the drawer", async () => {
    const router = createMemoryRouter(
      [{ path: "/spct/alumni/admin", Component: ProtectedLayout, children: addCrumbsToRoutes(buildFullPaths(protectedViewsRoutes)) }],
      { initialEntries: ["/spct/alumni/admin/dashboard"] },
    );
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

    // Sider, header, headline figures and a page of registrants.
    await waitFor(() => text().includes("Showing 1–8 of") && text().includes("Total revenue collected"));
    expect(text()).toContain("Check-In Station");
    expect(text()).toContain("74th Grand Alumni Homecoming");
    const before = Number(buttonNamed("Verify payments")!.textContent!.replace(/\D/g, ""));
    expect(before).toBeGreaterThan(0);

    // Open the drawer on the oldest proof and approve it.
    act(() => buttonNamed("Verify payments")!.click());
    await waitFor(() => text().includes("Quick operations") && text().includes("Our record"));
    act(() => buttonNamed("Approve")!.click());

    await waitFor(() => {
      const count = Number(buttonNamed("Verify payments")?.textContent?.replace(/\D/g, ""));
      return count === before - 1;
    });
  }, 30_000);
});
