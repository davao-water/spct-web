import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ISpctError } from "../../../models/data/spct/spct.common.model";
import type { IEventHomeResponse, IMyRegistrationResponse } from "../../../models/data/spct/spct.public.response";
import { publicRoutes } from "../../../routes/public.routes";
import { SpctPublicServices } from "../../../services/data/spct/spct.public.services";
import {
  EMPTY_DRAFT,
  useRegistrationDraftStore,
  type IRegistrationDraft,
} from "../../../store/data/public/registration.draft.store";

vi.mock("../../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: {
    eventHome: vi.fn(),
    batchTotals: vi.fn(async () => []),
    register: vi.fn(),
    requestCode: vi.fn(),
    verifyCode: vi.fn(),
    mine: vi.fn(),
    pass: vi.fn(),
    addClassmate: vi.fn(),
    cancelAttendee: vi.fn(),
    logout: vi.fn(),
  },
}));

// Not the local rehearsal: no captured-mail box, and no request for the gateway session.
vi.mock("../../../utils/spct.http.utils", async (original) => ({
  ...(await original<typeof import("../../../utils/spct.http.utils")>()),
  ensureGatewaySession: vi.fn(async () => ({ csrfToken: "test", rehearsal: false })),
}));

const api = vi.mocked(SpctPublicServices);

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

const EVENT: IEventHomeResponse = {
  slug: "homecoming-2027",
  title: "74th Grand Alumni Homecoming",
  venue: "Saint Peter’s College of Toril",
  startsAt: "2027-05-16T07:00:00.000Z",
  zone: "Asia/Manila",
  timeConfirmed: false,
  host: { batch: 2002, label: "DosMildos" },
  batches: { min: 1948, max: 2027 },
  theme: "Mindanaoan",
  state: "live",
  open: { registration: true, walkIn: true, gate: true },
  classmateLimit: 10,
  consentVersion: "draft-1",
  admissionCentavos: 0,
};

const UNAUTHENTICATED: ISpctError = { status: 401, code: "unauthenticated", message: "Your sign-in has ended. Ask for a new code." };

const CONTACT: Partial<IRegistrationDraft> = {
  first: "Alex",
  last: "Example",
  batch: 2002,
  city: "Davao City",
  email: "alex@example.org",
  phone: "0917 123 4567",
};

const MINE: IMyRegistrationResponse = {
  reference: "SPCT-7K3Q-9XW2",
  contact: { name: { first: "Alex", last: "Example" }, batch: 2002, email: "alex@example.org", phone: "+639171234567", updates: false },
  registeredAt: "2026-12-17T00:00:00.000Z",
  attendees: [
    { id: "a1", name: "Sam Example", batch: 2002, organizer: false, status: "active", hasPass: true },
    { id: "a2", name: "Jo Example", batch: 2002, organizer: false, status: "review", hasPass: false },
  ],
  classmateLimit: 10,
  classmatesLeft: 8,
};

let root: Root | undefined;
beforeEach(() => {
  vi.clearAllMocks();
  api.eventHome.mockResolvedValue(EVENT);
  api.mine.mockRejectedValue(UNAUTHENTICATED);
  useRegistrationDraftStore.getState().reset();
});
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
  Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim().includes(name));

const click = (name: string) => {
  const button = buttonNamed(name);
  if (!button) throw new Error(`No "${name}" button. Screen: ${text().slice(0, 800)}`);
  act(() => button.click());
};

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

/** Types into a React-controlled input or textarea the way a user would. */
const typeInto = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

const seed = (completed: number, draft: Partial<IRegistrationDraft>) =>
  useRegistrationDraftStore.setState({ completed, draft: { ...EMPTY_DRAFT, ...draft }, fieldErrors: {} });

describe("Registration", () => {
  it("asks for the first name on step 1", async () => {
    render("/spct/alumni/register/details");
    await waitFor(() => !!buttonNamed("Continue") && text().includes("Will you attend?"));
    click("Continue");
    // On a cold test run (files still compiling) the first validation takes several seconds.
    await waitFor(() => text().includes("Enter your first name."), 12_000);
    expect(text()).toContain("Choose your graduation year.");
    expect(text()).toContain("Tell us if you’re coming.");
  }, 20_000);

  it("won't open a later step before the earlier ones are done", async () => {
    const router = render("/spct/alumni/register/review");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/details");
  }, 20_000);

  it("registers classmates only: pasted names, then {attending: false, classmates, authorized: true}", async () => {
    seed(1, { ...CONTACT, attending: false });
    api.register.mockResolvedValue({
      data: { reference: "SPCT-7K3Q-9XW2", attendees: 2, passes: 2, review: 0, admissionCentavos: 0, challengeId: "c-1" },
    });
    const router = render("/spct/alumni/register/classmates");
    await waitFor(() => text().includes("You’re the contact only. Add at least one attendee.") && !!buttonNamed("Paste names"));

    // A contact who isn't coming must list someone.
    click("Continue");
    await waitFor(() => !!document.querySelector("[role=alert]"));
    expect(document.querySelector("[role=alert]")?.textContent).toContain("Add at least one attendee.");

    click("Paste names");
    await waitFor(() => !!document.querySelector("#paste-names"));
    typeInto(document.querySelector<HTMLTextAreaElement>("#paste-names")!, "Sam Example\nExample, Jo\nPlato");
    // The preview reads each line before anything is added, and flags the one it can't.
    await waitFor(() => text().includes("2 ready to add · 1 to fix"));
    expect(text()).toContain("Add a last name");
    click("Add 2 classmates");
    await waitFor(() => text().includes("Classmates (2 of 10)"));

    click("Continue");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/review");
    await waitFor(() => text().includes("Attendees (2)") && text().includes("Admission") && text().includes("Free"));

    act(() => document.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    click("Submit registration");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/passes");

    expect(api.register).toHaveBeenCalledTimes(1);
    const [body, key] = api.register.mock.calls[0];
    expect(body).toEqual({
      contact: { name: { first: "Alex", last: "Example", city: "Davao City" }, batch: 2002, email: "alex@example.org", phone: "0917 123 4567" },
      attending: false,
      classmates: [
        { first: "Sam", last: "Example" },
        { first: "Jo", last: "Example" },
      ],
      consentVersion: "draft-1",
      authorized: true,
      updates: false,
    });
    expect(key).toMatch(/^[A-Za-z0-9_-]{16,}$/);
    await waitFor(() => text().includes("SPCT-7K3Q-9XW2") && text().includes("We emailed a 6-digit code to alex@example.org"));
  }, 30_000);

  it("puts a field the server refused back on its step", async () => {
    seed(2, { ...CONTACT, attending: true });
    api.register.mockRejectedValue({
      status: 422,
      code: "invalid",
      message: "Check the highlighted fields.",
      fields: { "contact.email": "Enter a valid email address." },
    } satisfies ISpctError);
    const router = render("/spct/alumni/register/review");
    await waitFor(() => text().includes("Check your registration") && !!buttonNamed("Submit registration"));

    act(() => document.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    click("Submit registration");

    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/details");
    await waitFor(() => text().includes("Enter a valid email address."));
    const email = document.querySelector<HTMLInputElement>("input[type=email]")!;
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(text()).toContain("Fix the highlighted fields.");
  }, 30_000);

  it("shows the passes once the emailed code is right", async () => {
    useRegistrationDraftStore.setState({
      done: { reference: "SPCT-7K3Q-9XW2", attendees: 2, passes: 1, review: 1, admissionCentavos: 0, challengeId: "c-1", email: "alex@example.org", batch: 2002, sentAt: Date.now() },
    });
    api.verifyCode.mockImplementation(async () => {
      api.mine.mockResolvedValue(MINE);
      return { verified: true };
    });
    api.pass.mockResolvedValue({ token: "opaque-token-a1", name: "Sam Example", batch: 2002, reference: "SPCT-7K3Q-9XW2" });

    render("/spct/alumni/register/passes");
    await waitFor(() => !!document.querySelector("#access-code"));
    expect(text()).toContain("waiting for a quick check by the committee");
    // One code a minute: asking again straight away would only get a dead code.
    expect(buttonNamed("You can ask for a new code in")?.disabled).toBe(true);

    typeInto(document.querySelector<HTMLInputElement>("#access-code")!, "12345");
    click("Show my passes");
    await waitFor(() => text().includes("Enter the 6-digit code from the email."));
    expect(api.verifyCode).not.toHaveBeenCalled();

    typeInto(document.querySelector<HTMLInputElement>("#access-code")!, "123456");
    click("Show my passes");

    await waitFor(() => !!document.querySelector("[aria-label='Pass for Sam Example'] svg"));
    expect(api.verifyCode.mock.calls[0][0]).toEqual({ challengeId: "c-1", code: "123456" });
    expect(api.pass).toHaveBeenCalledWith("a1");
    expect(text()).toContain("Batch 2002 · May 16, 2027");
    expect(text()).toContain("Print all / Save as PDF");
    expect(text()).toContain("Waiting for a quick check: Jo Example.");
  }, 30_000);

  it("says so calmly when registration isn't open", async () => {
    api.eventHome.mockResolvedValue({ ...EVENT, state: "draft", open: { registration: false, walkIn: false, gate: false } });
    render("/spct/alumni/register/details");
    await waitFor(() => text().includes("Registration isn’t open yet"));
    expect(buttonNamed("Continue")).toBeUndefined();
  }, 20_000);
});

describe("My Registration", () => {
  it("signs in with reference, email and code, then lists the group", async () => {
    api.requestCode.mockResolvedValue({ challengeId: "c-9" });
    api.verifyCode.mockImplementation(async () => {
      api.mine.mockResolvedValue(MINE);
      return { verified: true };
    });
    render("/spct/alumni/my-registration");
    await waitFor(() => !!document.querySelector("input[type=email]") && !!buttonNamed("Email me a code"));

    typeInto(document.querySelector<HTMLInputElement>("#my-registration-sign-in_reference")!, "spct 7k3q 9xw2");
    typeInto(document.querySelector<HTMLInputElement>("input[type=email]")!, "alex@example.org");
    click("Email me a code");
    await waitFor(() => text().includes("If those details match a registration, we’ve emailed a code."));
    expect(api.requestCode.mock.calls[0][0]).toEqual({ reference: "spct 7k3q 9xw2", email: "alex@example.org" });

    typeInto(document.querySelector<HTMLInputElement>("#access-code")!, "654321");
    click("Sign in");
    await waitFor(() => text().includes("GROUP REFERENCE") && text().includes("SPCT-7K3Q-9XW2"));
    expect(text()).toContain("Pass ready");
    expect(text()).toContain("Waiting for a quick check");
    expect(text()).toContain("Free");
    expect(buttonNamed("Add classmate")).toBeDefined();
  }, 30_000);
});

describe("Home", () => {
  it("renders every section with the site's data", async () => {
    render("/spct/alumni");
    await waitFor(() => text().includes("Registration and check-in"));
    expect(text()).toContain("DAYS");
    expect(text()).toContain("REGISTER NOW");
  }, 20_000);
});
