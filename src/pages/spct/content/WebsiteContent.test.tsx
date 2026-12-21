import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import dayjs from "dayjs";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { applyFormat, manilaIso, manilaWall, payloadFromForm } from "../../../hook/spct/content.form.hook";
import type { IContentEntry } from "../../../models/data/spct/spct.content.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import WebsiteContent from "./WebsiteContent";

const api = vi.hoisted(() => ({ list: vi.fn(), item: vi.fn(), preview: vi.fn(), create: vi.fn(), revise: vi.fn(), publish: vi.fn(), archive: vi.fn() }));
const staff = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock("../../../services/data/spct/spct.content.services", () => ({ SpctContentServices: api }));
vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: staff }));
vi.mock("../../../services/data/spct/spct.merch.services", () => ({
  SpctMerchServices: { products: () => Promise.resolve({ salesOpen: true, methods: [], products: [] }) },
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

const entry = (over: Partial<IContentEntry> = {}): IContentEntry => ({
  id: "e1",
  section: "faqs",
  position: 1,
  version: 3,
  title: "When is homecoming?",
  state: "published",
  revision: 1,
  updatedAt: "2026-12-20T01:00:00.000Z",
  updatedBy: "Content Lead",
  live: { revision: 1, publishAt: "2026-12-20T01:00:00.000Z" },
  ...over,
});

const counts = { published: 1, draft: 1, scheduled: 0, archived: 0, expired: 0 };

beforeEach(() => {
  vi.clearAllMocks();
  staff.profile.mockResolvedValue({ name: "Content Lead", roles: ["content_manager"], permissions: ["content"], batches: [] });
  api.list.mockResolvedValue({
    items: [entry(), entry({ id: "e2", position: 2, version: 1, title: "Can I bring guests?", state: "draft", live: undefined, draftRevision: 1 })],
    total: 2,
    page: 1,
    pageSize: 100,
    counts,
  });
});

const text = () => document.body.textContent ?? "";
const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};
const byLabel = <T extends HTMLElement = HTMLButtonElement>(label: string) => document.querySelector<T>(`[aria-label="${label}"]`);
const buttonText = (label: string) => Array.from(document.querySelectorAll("button")).find((b) => b.textContent?.trim() === label);
const click = (el: HTMLElement | null | undefined) => {
  if (!el) throw new Error(`No such control. Screen: ${text().slice(0, 1500)}`);
  act(() => el.click());
};
const setValue = (el: HTMLInputElement | HTMLTextAreaElement, value: string) =>
  act(() => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

const render = (path = "/?section=faqs") => {
  const router = createMemoryRouter([{ path: "/", Component: WebsiteContent }], { initialEntries: [path] });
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

describe("Website content", () => {
  it("lists a section in website order and moves an entry with its newest fields unchanged", async () => {
    const payload = { title: "When is homecoming?", body: "Sunday, May 16, 2027.", group: "Event" };
    api.item.mockResolvedValue({ id: "e1", version: 4, data: { section: "faqs", position: 1, revisions: [{ revision: 1, state: "live", payload, by: "Content Lead" }] } });
    api.revise.mockResolvedValue({ id: "e1", version: 5, status: "moved", data: { revision: 1, section: "faqs" } });
    render();
    await waitFor(() => text().includes("Can I bring guests?") && !!byLabel("Move When is homecoming? down"));

    expect(api.list).toHaveBeenCalledWith({ section: "faqs", pageSize: 100 });
    expect(text()).toContain("Version 1 live since 20 Dec 2026, 9:00 AM");
    // The first entry can't move up, the last can't move down.
    expect(byLabel("Move When is homecoming? up")).toBeNull();
    expect(byLabel("Move Can I bring guests? down")).toBeNull();

    click(byLabel("Move When is homecoming? down"));
    await waitFor(() => api.revise.mock.calls.length === 1);
    // The fresh version from GET content/{id} goes in If-Match, not the list's older one.
    expect(api.revise).toHaveBeenCalledWith("e1", { section: "faqs", payload, position: 2 }, 4, expect.any(String));
  });

  it("saves a new draft at the end of the section and shows the server's field error beside the body", async () => {
    api.create.mockRejectedValue({
      status: 422,
      code: "invalid",
      message: "Check the highlighted fields.",
      fields: { "payload.body": "“javascript:x” isn’t an allowed link." },
    });
    render();
    await waitFor(() => !!buttonText("Add question") && !buttonText("Add question")!.disabled && text().includes("Can I bring guests?"));
    click(buttonText("Add question"));
    await waitFor(() => !!byLabel<HTMLInputElement>("Question"));

    setValue(byLabel<HTMLInputElement>("Question")!, "Where do I park?");
    setValue(byLabel<HTMLInputElement>("Topic")!, "Event day");
    const body = byLabel<HTMLTextAreaElement>("Answer")!;
    setValue(body, "Use the side gate");
    // The toolbar inserts the subset's syntax, and the live preview reads it.
    act(() => body.setSelectionRange(0, 0));
    click(byLabel("Heading"));
    await waitFor(() => body.value === "## Use the side gate");

    click(buttonText("Save draft"));
    await waitFor(() => api.create.mock.calls.length === 1);
    expect(api.create).toHaveBeenCalledWith(
      { section: "faqs", payload: { title: "Where do I park?", body: "## Use the side gate", group: "Event day" }, position: 3 },
      expect.any(String),
    );
    await waitFor(() => text().includes("isn’t an allowed link"));
  });
});

describe("editor rules", () => {
  it("formats, builds each section's payload and sends Manila times with their offset", () => {
    expect(applyFormat("Gate 1\nGate 2", 0, 13, "bullets").text).toBe("- Gate 1\n- Gate 2");
    expect(applyFormat("Park\nWalk in", 0, 12, "steps").text).toBe("1. Park\n2. Walk in");
    expect(applyFormat("See map", 4, 7, "link")).toEqual({ text: "See [map](https://)", caret: 18 });

    expect(
      payloadFromForm("homepage", { title: " Homecoming ", body: "", line1: "One", line2: "Two", tag: "Balik.", cta: "Register", visible: ["time", "batches"] }),
    ).toMatchObject({ title: "Homecoming", line1: "One", hidden: expect.not.arrayContaining(["time", "batches"]) });
    // Blank optional text is left out so the server applies its own default ("General").
    expect(payloadFromForm("announcements", { title: "News", body: "", group: " ", pin: false })).toEqual({ title: "News", body: "", pin: false });

    expect(manilaIso(dayjs("2027-05-16T09:30"))).toBe("2027-05-16T09:30:00+08:00");
    expect(manilaWall("2027-05-16T01:30:00Z").format("YYYY-MM-DD HH:mm")).toBe("2027-05-16 09:30");
  });
});
