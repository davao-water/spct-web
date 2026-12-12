import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { publicRoutes } from "../../../routes/public.routes";
import { EMPTY_DRAFT, useRegistrationDraftStore } from "../../../store/data/public/registration.draft.store";
import { useRegistrantSessionStore } from "../../../store/data/public/registrant.session.store";
import { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import { mockApi } from "../../../services/mock/mock.db";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// React Router builds a fetch Request for each navigation with jsdom's
// AbortSignal, which Node's own Request refuses. Tests don't abort, so drop it.
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    super(input, init && { ...init, signal: undefined });
  }
} as typeof Request;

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
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
    root = null;
    rootMargin = "";
    thresholds = [];
  } as unknown as typeof IntersectionObserver;
  Element.prototype.scrollTo ??= () => {};
  Object.defineProperty(window, "innerWidth", { value: 1600, configurable: true });
});

let root: Root | undefined;
beforeEach(() => {
  useRegistrationDraftStore.getState().reset();
  useRegistrantSessionStore.getState().setToken(null);
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 6000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs)
      throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1200)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  }
};

const buttonNamed = (name: string) =>
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim().includes(name));

const render = (path: string) => {
  const router = createMemoryRouter(publicRoutes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    ),
  );
  return router;
};

/** Types into a React-controlled input the way a user would. */
const typeInto = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("Registration", () => {
  it("asks for the missing fields on step 1", async () => {
    render("/spct/alumni/register/about");
    await waitFor(() => !!buttonNamed("Continue"));
    act(() => buttonNamed("Continue")!.click());
    // On a cold test run (files still compiling) the first validation takes several seconds.
    await waitFor(() => text().includes("Enter your first name."), 12_000);
    expect(text()).toContain("Enter your email.");
  }, 20_000);

  it("won't open a later step before the earlier ones are done", async () => {
    const router = render("/spct/alumni/register/review");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/about");
  }, 20_000);

  it("submits from review, shows the pass, and lands in the admin's list", async () => {
    useRegistrationDraftStore.setState({
      completed: 5,
      draft: {
        ...EMPTY_DRAFT,
        firstName: "Test",
        lastName: "Petrean",
        email: "test.petrean@example.com",
        mobile: "917 555 0101",
        city: "Davao City",
        batch: 2010,
        program: "BS Accountancy",
        section: "St. Paul",
        type: "guest",
        guests: [{ key: 1, name: "Guest One", relationship: "Friend", meal: "Regular" }],
        method: PaymentMethodEnum.GCash,
        reference: "1234 567 890123",
        paidOn: new Date().toISOString(),
        amount: 2300,
        receiptFileName: "receipt.jpg",
      },
    });
    const router = render("/spct/alumni/register/review");
    // Totals appear once the event's fees load.
    await waitFor(() => text().includes("Looks right?") && text().includes("₱2,300"));
    expect(text()).toContain("GUESTS");
    expect(text()).toContain("Agree to 3 more to submit");

    Array.from(document.querySelectorAll<HTMLInputElement>("input[type=checkbox]")).forEach((box) =>
      act(() => box.click()),
    );
    await waitFor(() => !text().includes("more to submit"));
    act(() => buttonNamed("Submit registration")!.click());

    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/confirmed");
    await waitFor(() => text().includes("Test Petrean") && text().includes("SPCT-27-"));
    expect(text()).toContain("Payment pending verification");

    const list = await mockApi.registrants.getAll({ eventId: "1", search: "Test Petrean", page: 1, pageSize: 8 });
    expect(list.items[0]?.fullName).toBe("Test Petrean");
    expect(list.items[0]?.proofId).toBeDefined();
  }, 30_000);
});

describe("Home", () => {
  it("renders every section with the site's data", async () => {
    render("/spct/alumni");
    await waitFor(() => text().includes("Registration and check-in") && text().includes("Verify your payment early"));
    expect(text()).toContain("DAYS");
    expect(text()).toContain("REGISTER NOW");
  }, 20_000);
});

describe("My Registration", () => {
  it("signs in by emailed link and shows the record", async () => {
    const router = render("/spct/alumni/my-registration");
    await waitFor(() => !!document.querySelector("input[type=email]") && !buttonNamed("Email me a link")?.className.includes("loading"));
    typeInto(document.querySelector<HTMLInputElement>("input[type=email]")!, "raymond.sunga@gmail.com");
    act(() => buttonNamed("Email me a link")!.click());

    await waitFor(() => text().includes("Check your email") && text().includes("r••••@gmail.com"));
    const preview = Array.from(document.querySelectorAll("a")).find((a) => a.textContent?.includes("Open the link"));
    act(() => preview!.click());

    await waitFor(() => router.state.location.pathname === "/spct/alumni/my-registration/record");
    await waitFor(() => text().includes("Hi, Raymond") && text().includes("Liza Sunga, Miguel Sunga"));
    expect(text()).toContain("SPCT-27-000482");
  }, 30_000);
});
