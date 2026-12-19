import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, message } from "antd";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { incidentChanges } from "../../../hook/spct/incident.modal.hook";
import type { IAward, IDraw, IOperationDetail, IOperationsSummary, IRaffleSummary } from "../../../models/data/spct/spct.eventday.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import { useRaffleDeskStore } from "../../../store/data/spct/raffle.desk.store";
import { shiftSummaryText } from "../../../utils/spct.eventday.utils";
import { drawProblem, ruleText } from "../../../utils/spct.raffle.utils";
import AwardDialogs from "./AwardDialogs";

const api = vi.hoisted(() => ({
  raffleSummary: vi.fn(),
  draws: vi.fn(),
  claim: vi.fn(),
  redraw: vi.fn(),
}));
const staff = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock("../../../services/data/spct/spct.eventday.services", () => ({ SpctEventDayServices: api }));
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
  act(() => {
    useRaffleDeskStore.getState().closeAward();
    useRaffleDeskStore.getState().present(undefined);
    useRaffleDeskStore.getState().applyFilter({});
  });
  document.body.innerHTML = "";
});

const award = (over: Partial<IAward> = {}): IAward => ({
  id: "w1",
  drawId: "d1",
  round: 2,
  attendeeId: "a1",
  name: "Elena Abellana",
  batch: 2004,
  prize: { id: "p1", name: "SPCT Homecoming Bundle", sponsor: "DosMildos" },
  drawnAt: "2027-05-16T07:00:00Z",
  status: "unclaimed",
  claimedAt: null,
  claimedBy: null,
  redrawnAt: null,
  redrawnBy: null,
  reason: null,
  replaces: null,
  replacedBy: null,
  version: 1,
  ...over,
});

const rules = { requireCheckin: true, repeatWinners: false, batch: 2004, source: null };

const summary = (over: Partial<IRaffleSummary> = {}): IRaffleSummary => ({
  drawOpen: true,
  rules,
  eligible: 0,
  prizesLeft: 3,
  winners: 2,
  unclaimed: 2,
  pendingDuplicates: 0,
  maxWinners: 5,
  latest: null,
  ...over,
});

const draw = (winners: IAward[], over: Partial<IDraw> = {}): IDraw => ({
  id: "d1",
  round: 2,
  code: "RF-002",
  prize: { id: "p1", name: "SPCT Homecoming Bundle", sponsor: "DosMildos", category: "Door prize" },
  rules,
  count: winners.length,
  eligible: 20,
  replaces: null,
  reason: null,
  drawnAt: "2027-05-16T07:00:00Z",
  drawnBy: "Raffle Desk",
  winners,
  ...over,
});

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};

const render = (a: IAward, dialog: "details" | "claim" | "redraw") => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={queryClient}>
        <ConfigProvider theme={buildThemeConfig()}>
          <AwardDialogs />
        </ConfigProvider>
      </QueryClientProvider>,
    ),
  );
  act(() => useRaffleDeskStore.getState().openAward(a, dialog));
};

const buttonIn = (label: string) => {
  const modals = Array.from(document.querySelectorAll(".ant-modal"));
  return Array.from(modals[modals.length - 1]?.querySelectorAll<HTMLButtonElement>("button") ?? []).find((b) => b.textContent?.trim() === label);
};
const click = (el: HTMLElement | undefined) => {
  if (!el) throw new Error(`No such button. Screen: ${text().slice(0, 1500)}`);
  act(() => el.click());
};
const setInput = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeEach(() => {
  vi.clearAllMocks();
  staff.profile.mockResolvedValue({ name: "Raffle Desk", roles: ["raffle_committee"], permissions: ["raffle"], batches: [] });
  api.raffleSummary.mockResolvedValue(summary());
  api.draws.mockResolvedValue({ items: [draw([award(), award({ id: "w2", attendeeId: "a2", name: "Inday Abellana", batch: 1998 })])], total: 1, page: 1, pageSize: 100 });
});

describe("Award dialogs", () => {
  it("records a pickup with the award's version and names who records it", async () => {
    api.claim.mockResolvedValue({ data: award({ status: "claimed", claimedBy: "Raffle Desk", claimedAt: "2027-05-16T07:20:00Z", version: 2 }) });
    render(award(), "claim");
    await waitFor(() => text().includes("Recorded by Raffle Desk."));
    expect(text()).toContain("Verify the winner’s pass before releasing the prize.");

    click(buttonIn("Confirm release"));
    await waitFor(() => api.claim.mock.calls.length === 1);
    expect(api.claim).toHaveBeenCalledWith("w1", 1, expect.any(String));
    // The details then show who released it.
    await waitFor(() => text().includes("Released by"));
  }, 30_000);

  it("closes and says so when someone else acted on the award first (412)", async () => {
    const warning = vi.spyOn(message, "warning").mockImplementation((() => undefined) as never);
    api.claim.mockRejectedValue({ status: 412, code: "stale", message: "This record changed since you opened it." });
    render(award(), "claim");
    await waitFor(() => !!buttonIn("Confirm release"));
    click(buttonIn("Confirm release"));
    await waitFor(() => warning.mock.calls.length === 1);
    expect(String(warning.mock.calls[0][0])).toMatch(/^Someone else updated this award first/);
    expect(useRaffleDeskStore.getState().award).toBeUndefined();
    expect(api.claim).toHaveBeenCalledWith("w1", 1, expect.any(String));
    warning.mockRestore();
  }, 30_000);

  it("needs a reason to redraw, sends the desk's filters, and shows an empty pool plainly", async () => {
    act(() => useRaffleDeskStore.getState().applyFilter({ batch: 2004 }));
    api.redraw.mockRejectedValue({ status: 409, code: "no_eligible", message: "Nobody else is eligible. The original winner stays." });
    render(award(), "redraw");
    await waitFor(() => text().includes("0 eligible replacements"));
    expect(text()).toContain("Checked in · One win · Batch 2004 · All sources");

    click(buttonIn("Confirm redraw"));
    await waitFor(() => text().includes("Enter a reason"));
    expect(api.redraw).not.toHaveBeenCalled();

    setInput(document.querySelector<HTMLInputElement>('.ant-modal input[aria-label="Reason"]')!, "Absent after final call");
    click(buttonIn("Confirm redraw"));
    await waitFor(() => api.redraw.mock.calls.length === 1);
    expect(api.redraw).toHaveBeenCalledWith("w1", { reason: "Absent after final call", batch: 2004 }, 1, expect.any(String));
    await waitFor(() => text().includes("Nobody else is eligible. The original winner stays."));
    // Nothing presented: the original winner stays.
    expect(useRaffleDeskStore.getState().presentation).toBeUndefined();
  }, 30_000);

  it("presents the replacement after a redraw", async () => {
    const replacement = draw([award({ id: "w3", attendeeId: "a3", name: "Sam Reyes", batch: 2010, round: 3, drawId: "d3", replaces: "w1" })], {
      id: "d3",
      round: 3,
      code: "RF-003",
      replaces: "w1",
      reason: "Absent",
    });
    api.redraw.mockResolvedValue({ data: replacement });
    render(award(), "redraw");
    await waitFor(() => !!document.querySelector('.ant-modal input[aria-label="Reason"]'));
    setInput(document.querySelector<HTMLInputElement>('.ant-modal input[aria-label="Reason"]')!, "Absent");
    click(buttonIn("Confirm redraw"));
    await waitFor(() => useRaffleDeskStore.getState().presentation !== undefined);
    expect(useRaffleDeskStore.getState().presentation).toEqual({ mode: "result", draw: replacement });
  }, 30_000);

  it("shows a redrawn award's reason and links its replacement", async () => {
    const redrawn = award({ status: "redrawn", redrawnAt: "2027-05-16T07:30:00Z", redrawnBy: "Raffle Desk", reason: "Absent after final call", replacedBy: "w3", version: 2 });
    const next = award({ id: "w3", attendeeId: "a3", name: "Sam Reyes", batch: 2010, round: 3, drawId: "d3", replaces: "w1" });
    api.draws.mockResolvedValue({ items: [draw([next], { id: "d3", round: 3, code: "RF-003" }), draw([redrawn])], total: 2, page: 1, pageSize: 100 });
    render(redrawn, "details");
    await waitFor(() => text().includes("Sam Reyes · Batch 2010 · RF-003"));
    expect(text()).toContain("Absent after final call");
    // A redrawn result can't be claimed or redrawn again.
    expect(buttonIn("Mark claimed")).toBeUndefined();
    expect(buttonIn("Redraw")).toBeUndefined();
  }, 30_000);
});

describe("Raffle and event-day helpers", () => {
  it("words the rules and refuses a draw that can't run", () => {
    expect(ruleText({ requireCheckin: true, repeatWinners: false, batch: null, source: null })).toBe("Checked in · One win · All batches · All sources");
    expect(ruleText({ requireCheckin: false, repeatWinners: true, batch: 1998, source: "walk_in" })).toBe("Active registrations · Repeat wins allowed · Batch 1998 · Walk-in");
    const prize = { id: "p", name: "P", sponsor: "S", category: null, qty: 2, awarded: 1, remaining: 1, hidden: false, status: "available" as const, version: 1 };
    expect(drawProblem({ open: false, prize, count: 1, eligible: 5 })).toBe("Draws are closed in event settings.");
    expect(drawProblem({ open: true, prize: { ...prize, status: "paused" }, count: 1, eligible: 5 })).toBe("Select an available prize.");
    expect(drawProblem({ open: true, prize: { ...prize, remaining: 0 }, count: 1, eligible: 5 })).toMatch(/already awarded/);
    expect(drawProblem({ open: true, prize, count: 2, eligible: 5 })).toMatch(/remaining prize quantity/);
    expect(drawProblem({ open: true, prize, count: 1, eligible: 0 })).toMatch(/Nobody is eligible/);
    expect(drawProblem({ open: true, prize, count: 1, eligible: 5 })).toBe("");
  });

  it("sends only what changed on an incident, always with the note", () => {
    const before = {
      id: "o1", kind: "incident", stationId: "s1", station: "Main entrance", title: "Scanner down", ownerLabel: "Ben", priority: "High",
      status: "Open", note: "Switched", createdBy: "Lead", createdAt: "", updatedAt: "", updatedBy: "Lead", version: 2, history: [],
    } as IOperationDetail;
    expect(incidentChanges(before, { title: "Scanner down", location: "s1", priority: "High", ownerLabel: "Ben", status: "Resolved", note: " Replaced " })).toEqual({
      status: "Resolved",
      note: "Replaced",
    });
    expect(incidentChanges(before, { title: "Scanner down", location: "venue", priority: "Normal", ownerLabel: "Ana", status: "Open", note: "Moved" })).toEqual({
      stationId: null,
      priority: "Normal",
      ownerLabel: "Ana",
      note: "Moved",
    });
  });

  it("builds the shift summary from the server's figures", () => {
    const s: IOperationsSummary = {
      event: { title: "74th Grand Alumni Homecoming", venue: "SPCT", startsAt: "2027-05-16T07:00:00Z", zone: "Asia/Manila" },
      generatedAt: "2027-05-16T09:00:00Z",
      generatedBy: "Event Lead",
      stations: [{ id: "s1", label: "Main entrance", status: "Ready", lead: "Ana", updatedAt: null, version: 2 }],
      ready: 1,
      checks: [
        { key: "cash", team: "Treasury", text: "Verify starting cash.", id: "c1", done: true, by: "Lead", at: "2027-05-16T05:00:00Z", version: 1 },
        { key: "stage", team: "Stage", text: "Test the venue screen.", id: null, done: false, by: null, at: null, version: null },
      ],
      checksDone: 1,
      openIncidents: [],
      handovers: [],
      present: 24,
      active: 53,
      awaitingPickup: 3,
      eligible: 17,
    };
    const t = shiftSummaryText(s);
    expect(t).toContain("16 May 2027, 5:00 PM PHT · Event Lead");
    expect(t).toContain("1/1 stations ready · 1/2 checks complete");
    expect(t).toContain("24 checked in of 53 active registrations");
    expect(t).toContain("  Stage · Test the venue screen.");
    expect(t).not.toContain("Treasury · Verify");
    expect(t).toContain("0 open incidents");
  });
});
