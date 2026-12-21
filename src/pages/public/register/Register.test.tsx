import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ISpctError } from "../../../models/data/spct/spct.common.model";
import type { IPublicContentResponse } from "../../../models/data/spct/spct.content.public.response";
import type { ICatalogResponse } from "../../../models/data/spct/spct.merch.response";
import type { IEventHomeResponse, IMyRegistrationResponse } from "../../../models/data/spct/spct.public.response";
import { publicRoutes } from "../../../routes/public.routes";
import { SpctMerchServices } from "../../../services/data/spct/spct.merch.services";
import { SpctPublicServices } from "../../../services/data/spct/spct.public.services";
import { useMerchBagStore } from "../../../store/data/public/merch.bag.store";
import {
  EMPTY_DRAFT,
  useRegistrationDraftStore,
  type IPlannedOrder,
  type IRegistrationDraft,
} from "../../../store/data/public/registration.draft.store";

vi.mock("../../../services/data/spct/spct.public.services", () => ({
  SpctPublicServices: {
    eventHome: vi.fn(),
    batchTotals: vi.fn(async () => []),
    content: vi.fn(),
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

vi.mock("../../../services/data/spct/spct.merch.services", () => ({
  SpctMerchServices: { catalog: vi.fn(), placeMyOrder: vi.fn() },
}));

// Not the local rehearsal: no captured-mail box, and no request for the gateway session.
vi.mock("../../../utils/spct.http.utils", async (original) => ({
  ...(await original<typeof import("../../../utils/spct.http.utils")>()),
  ensureGatewaySession: vi.fn(async () => ({ csrfToken: "test", rehearsal: false })),
}));

const api = vi.mocked(SpctPublicServices);
const merchApi = vi.mocked(SpctMerchServices);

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
  orders: [],
};

const COMPLETE = "p-complete";
const TEE = "p-tee";
const CAP = "p-cap";
const sku = (label: string, available = true) => ({ skuId: `sku-${label}`, label, available, low: false });
const standard = (productId: string, name: string) => ({ productId, name, qty: 1, variants: [{ ...sku(name), skuId: `sku-${productId}`, label: "Standard" }] });
const SHIRT_PART = { productId: TEE, name: "Cotton T-shirt", qty: 1, variants: [sku("S"), sku("M"), sku("L"), sku("XL", false)] };
const CATALOG: ICatalogResponse = {
  salesOpen: true,
  methods: ["cash", "gcash", "bank"],
  products: [
    {
      id: COMPLETE, code: "SPCT-01", name: "Complete bundle", category: "Bundles", price: 500000, kind: "bundle", available: true,
      description: "Embroidered cap, cotton T-shirt, stainless steel bottle, canvas tote and golf umbrella.",
      options: [standard(CAP, "Embroidered cap"), SHIRT_PART, standard("p-bottle", "Sports tumbler"), standard("p-tote", "Canvas tote"), standard("p-umbrella", "Golf umbrella")],
    },
    { id: CAP, code: "SPCT-04", name: "Embroidered cap", category: "Accessories", price: 100000, kind: "item", available: true, options: [standard(CAP, "Embroidered cap")] },
    { id: TEE, code: "SPCT-05", name: "Cotton T-shirt", category: "Apparel", price: 150000, kind: "item", available: true, options: [SHIRT_PART] },
  ],
};
const COMPLETE_M = ["sku-p-cap", "sku-M", "sku-p-bottle", "sku-p-tote", "sku-p-umbrella"];

const published = { position: 1, summary: "", publishedAt: "2026-12-01T00:00:00.000Z" };
/** GET /public/content, as the rehearsal publishes it (trimmed). */
const CONTENT: IPublicContentResponse = {
  sections: {
    homepage: [
      {
        ...published,
        id: "h-1",
        section: "homepage",
        title: "74th Grand Alumni Homecoming",
        body: "",
        line1: "Managlahi man ang dalan,",
        line2: "usa’g gigikanan.",
        tag: "Balik. Magkita. Magsadya.",
        cta: "Register now",
        hidden: ["sponsors"],
      },
    ],
    announcements: [
      {
        ...published,
        id: "a1b2c3d4-0000-4000-8000-000000000001",
        section: "announcements",
        title: "Registration is free",
        body: "Admission is sponsored by **DosMildos**.\n\n- Register yourself\n- Register your classmates",
        summary: "Admission is sponsored by DosMildos. Register yourself Register your classmates",
        group: "Registration",
        pin: true,
      },
    ],
    program: [{ ...published, id: "p-1", section: "program", title: "Registration and check-in", body: "", time: "15:00", place: "Gate" }],
    sponsors: [{ ...published, id: "s-1", section: "sponsors", title: "Petrean Builders", body: "", group: "Major" }],
    merchandise: [],
    faqs: [],
    gallery: [],
    committee: [{ ...published, id: "m-1", section: "committee", title: "DosMildos", body: "Batch 2002", summary: "Batch 2002", group: "Host committee" }],
    contact: [
      { ...published, id: "c-1", section: "contact", title: "Alumni office", body: "Toril, Davao City", summary: "Toril, Davao City", email: "alumni@example.org" },
    ],
    sharing: [],
  },
};

let root: Root | undefined;
beforeEach(() => {
  vi.clearAllMocks();
  api.eventHome.mockResolvedValue(EVENT);
  api.content.mockResolvedValue(CONTENT);
  api.mine.mockRejectedValue(UNAUTHENTICATED);
  merchApi.catalog.mockResolvedValue(CATALOG);
  useRegistrationDraftStore.getState().reset();
  useMerchBagStore.setState({ lines: [], previous: undefined });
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
    // Merchandise is optional: skipping it keeps admission free.
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/merchandise" && !!buttonNamed("Skip merchandise"));
    click("Skip merchandise");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/review");
    expect(text()).toContain("No merchandise selected.");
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
    seed(3, { ...CONTACT, attending: true });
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

/** Picks an option in a native select the way a user would. */
const choose = (selector: string, value: string) => {
  const field = document.querySelector<HTMLSelectElement>(selector);
  if (!field) throw new Error(`No select ${selector}. Screen: ${text().slice(0, 800)}`);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

const DONE = {
  reference: "SPCT-7K3Q-9XW2", attendees: 3, passes: 2, review: 1, admissionCentavos: 0 as const, challengeId: "c-1",
  email: "alex@example.org", batch: 2002, sentAt: Date.now(),
};

/** The contact attending, Sam (active) and Jo (waiting for a quick check). */
const MINE_GROUP: IMyRegistrationResponse = {
  ...MINE,
  attendees: [
    { id: "a0", name: "Alex Example", batch: 2002, organizer: true, status: "active", hasPass: true },
    { id: "a1", name: "Sam Example", batch: 2002, organizer: false, status: "active", hasPass: true },
    { id: "a2", name: "Jo Example", batch: 2002, organizer: false, status: "review", hasPass: false },
  ],
};

const line = (owner: string, productId: string, skuIds: string[], quantity: number, name: string, price: number) => ({
  key: `${owner}-${productId}`, owner, productId, skuIds, quantity, name, price, sizes: "",
});

const PLANNED: IPlannedOrder[] = [
  {
    owner: "contact", name: "Alex Example", apiName: "Alex Example", unique: true, organizer: true, key: "key-contact-0001",
    lines: [{ ...line("contact", COMPLETE, COMPLETE_M, 1, "Complete bundle", 500000), fromBag: "bag-1" }],
  },
  {
    owner: "k-sam", name: "Sam Example", apiName: "Sam Example", unique: true, organizer: false, key: "key-sam-000000001",
    lines: [line("k-sam", TEE, ["sku-L"], 2, "Cotton T-shirt", 150000)],
  },
  {
    owner: "k-jo", name: "Jo Example", apiName: "Jo Example", unique: true, organizer: false, key: "key-jo-0000000001",
    lines: [line("k-jo", CAP, ["sku-p-cap"], 1, "Embroidered cap", 100000)],
  },
];

describe("Registration · merchandise", () => {
  it("adds a bundle with a shirt size for an attendee and shows it on Review", async () => {
    seed(2, { ...CONTACT, attending: true, classmates: [{ key: "k-sam", first: "Sam", last: "Example" }] });
    const router = render("/spct/alumni/register/merchandise");
    await waitFor(() => !!document.querySelector("#merch-item") && text().includes("Skip this step to attend for free."));
    expect(text()).toContain("STEP 3 OF 5");

    choose("#merch-owner", "k-sam");
    choose("#merch-item", COMPLETE);
    // One size to choose (the shirt); the cap, bottle, tote and umbrella have none. Sold-out sizes can't be picked.
    await waitFor(() => !!document.querySelector(`#merch-part-${TEE}`));
    expect(document.querySelectorAll("select[id^='merch-part-']")).toHaveLength(1);
    expect(document.querySelector<HTMLOptionElement>(`#merch-part-${TEE} option[value='sku-XL']`)?.disabled).toBe(true);

    // Without a size it says so, beside the field.
    act(() => buttonNamed("Add · ₱5,000")!.click());
    await waitFor(() => text().includes("Choose a size for the cotton t-shirt."));

    choose(`#merch-part-${TEE}`, "sku-M");
    act(() => buttonNamed("Add · ₱5,000")!.click());
    await waitFor(() => text().includes("Merchandise (1)"));
    expect(useRegistrationDraftStore.getState().draft.merch).toMatchObject([
      { owner: "k-sam", productId: COMPLETE, skuIds: COMPLETE_M, quantity: 1, price: 500000, sizes: "Cotton T-shirt: M" },
    ]);

    click("Continue");
    await waitFor(() => router.state.location.pathname === "/spct/alumni/register/review");
    await waitFor(() => text().includes("Check your registration") && text().includes("Complete bundle"));
    const block = document.querySelector("[aria-label='Merchandise']")!.closest("section")!;
    expect(block.textContent).toContain("Sam Example");
    expect(block.textContent).toContain("Cotton T-shirt: M");
    expect(block.textContent).toContain("₱5,000");
    expect(buttonNamed("Submit registration")).toBeDefined();
  }, 30_000);

  it("reserves one order per person once the code is entered, and none for someone waiting for review", async () => {
    useRegistrationDraftStore.setState({ done: DONE, orders: PLANNED });
    useMerchBagStore.setState({ lines: [{ id: "bag-1", productId: COMPLETE, skuIds: COMPLETE_M, quantity: 1, name: "Complete bundle", price: 500000, sizes: "Cotton T-shirt: M" }] });
    api.verifyCode.mockImplementation(async () => {
      api.mine.mockResolvedValue(MINE_GROUP);
      return { verified: true };
    });
    api.pass.mockImplementation(async (id: string) => ({ token: `token-${id}`, name: id === "a0" ? "Alex Example" : "Sam Example", batch: 2002 }));
    merchApi.placeMyOrder.mockImplementation(async (body) => ({
      data: { number: body.attendeeId === "a0" ? "ORD-AAAAAA" : "ORD-BBBBBB", total: body.quotedTotal, payment: "unpaid" as const, pickup: null },
    }));

    render("/spct/alumni/register/passes");
    await waitFor(() => !!document.querySelector("#access-code"));
    // Nothing is reserved before the code signs this browser in.
    expect(merchApi.placeMyOrder).not.toHaveBeenCalled();
    typeInto(document.querySelector<HTMLInputElement>("#access-code")!, "123456");
    click("Show my passes");

    await waitFor(() => text().includes("Reserved · ORD-BBBBBB"));
    expect(merchApi.placeMyOrder).toHaveBeenCalledTimes(2);
    expect(merchApi.placeMyOrder.mock.calls[0]).toEqual([
      { attendeeId: "a0", items: [{ productId: COMPLETE, quantity: 1, skuIds: COMPLETE_M }], quotedTotal: 500000 },
      "key-contact-0001",
    ]);
    expect(merchApi.placeMyOrder.mock.calls[1]).toEqual([
      { attendeeId: "a1", items: [{ productId: TEE, quantity: 2, skuIds: ["sku-L"] }], quotedTotal: 300000 },
      "key-sam-000000001",
    ]);
    expect(text()).toContain("Reserved · ORD-AAAAAA · ₱5,000 · Unpaid");
    expect(text()).toContain("Reserved · ORD-BBBBBB · ₱3,000 · Unpaid");
    expect(text()).toContain("You can reserve merchandise for Jo Example after the committee’s quick check.");
    // The bag line that was reserved leaves the bag.
    expect(useMerchBagStore.getState().lines).toEqual([]);
  }, 30_000);

  it("shows a price change for that person without holding back the passes", async () => {
    useRegistrationDraftStore.setState({ done: DONE, orders: PLANNED.slice(0, 1) });
    api.verifyCode.mockImplementation(async () => {
      api.mine.mockResolvedValue(MINE_GROUP);
      return { verified: true };
    });
    api.pass.mockImplementation(async (id: string) => ({ token: `token-${id}`, name: id === "a0" ? "Alex Example" : "Sam Example", batch: 2002 }));
    merchApi.placeMyOrder.mockRejectedValue({ status: 409, code: "price_changed", message: "Prices changed. The total is now ₱5,500." } satisfies ISpctError);

    render("/spct/alumni/register/passes");
    await waitFor(() => !!document.querySelector("#access-code"));
    typeInto(document.querySelector<HTMLInputElement>("#access-code")!, "123456");
    click("Show my passes");

    await waitFor(() => text().includes("Prices changed. The total is now ₱5,500."));
    const alert = Array.from(document.querySelectorAll("[role=alert]")).find((a) => a.textContent?.includes("Prices changed"));
    expect(alert?.textContent).toContain("Reserve in My Registration");
    await waitFor(() => !!document.querySelector("[aria-label='Pass for Alex Example'] svg"));
    expect(document.querySelector("[aria-label='Pass for Sam Example']")).not.toBeNull();
    expect(merchApi.placeMyOrder).toHaveBeenCalledTimes(1);
  }, 30_000);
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
  it("renders every section from the event and the published content", async () => {
    render("/spct/alumni");
    await waitFor(() => text().includes("Registration and check-in"));
    expect(text()).toContain("DAYS");
    expect(text()).toContain("REGISTER NOW");
    expect(text()).toContain("Magkita.");
    expect(text()).toContain("Registration is free");
    // Staff hid the sponsors strip.
    expect(text()).not.toContain("Our sponsors");
  }, 20_000);
});

describe("Announcements and Contact", () => {
  it("reads an announcement by its address, body as Markdown", async () => {
    render("/spct/alumni/announcements/registration-is-free-a1b2c3d4");
    await waitFor(() => text().includes("Register your classmates"));
    expect(Array.from(document.querySelectorAll("strong")).some((s) => s.textContent === "DosMildos")).toBe(true);
  }, 20_000);

  it("says an unknown announcement isn't published", async () => {
    render("/spct/alumni/announcements/gone-ffffffff");
    await waitFor(() => text().includes("This announcement isn’t published"));
  }, 20_000);

  it("lists the contact entries and the committee", async () => {
    render("/spct/alumni/contact");
    await waitFor(() => text().includes("Alumni office") && text().includes("Host committee"));
    expect(document.querySelector('a[href="mailto:alumni@example.org"]')).not.toBeNull();
  }, 20_000);
});
