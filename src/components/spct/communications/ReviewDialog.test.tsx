import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider, message } from "antd";
import dayjs from "dayjs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fromCampaign, toCampaignRequest } from "../../../hook/spct/comm.compose.hook";
import type { ICampaignPreview } from "../../../models/data/spct/spct.comm.response";
import { buildThemeConfig } from "../../../store/common/theme.store";
import ReviewDialog from "./ReviewDialog";
import { countsText, groupReasons, isoToManila, manilaToIso, unknownToken } from "./comm.utils";

const api = vi.hoisted(() => ({ preview: vi.fn(), approve: vi.fn() }));
vi.mock("../../../services/data/spct/spct.comm.services", () => ({ SpctCommServices: api }));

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

const preview = (over: Partial<ICampaignPreview> = {}, version = 2) => ({
  id: "c1",
  version,
  data: {
    digest: "digest-1",
    eligible: 1,
    excluded: 2,
    recipients: [
      { attendeeId: "a1", name: "Pat Cruz", batch: 2002, address: "p•••@example.org", viaGroup: false },
      { attendeeId: "a2", name: "Sam Reyes", batch: 2002, address: "c•••@example.org", viaGroup: true, reason: "Shared email" },
      { attendeeId: "a3", name: "Jo Reyes", batch: 2002, address: "c•••@example.org", viaGroup: true, reason: "Shared email" },
    ],
    sample: { to: "p•••@example.org", subject: "Your pass, Pat Cruz", text: "Hi Pat Cruz of Batch 2002.", pass: true },
    ...over,
  },
});

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};

const button = (label: RegExp) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(".ant-modal button")).find((b) => label.test(b.textContent?.trim() ?? ""));

const click = (el: HTMLElement | undefined) => {
  if (!el) throw new Error(`No such button. Screen: ${text().slice(0, 1500)}`);
  act(() => el.click());
};

const render = (props: { onApproved?: () => void; onClose?: () => void } = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() =>
    root!.render(
      <QueryClientProvider client={queryClient}>
        <ConfigProvider theme={buildThemeConfig()}>
          <ReviewDialog campaignId="c1" onClose={props.onClose ?? (() => {})} onApproved={props.onApproved} />
        </ConfigProvider>
      </QueryClientProvider>,
    ),
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(message, "success").mockImplementation((() => undefined) as never);
});

describe("Review delivery", () => {
  it("shows the counts, the exclusions by reason and a personalized copy, then approves with the review's digest and version", async () => {
    api.preview.mockResolvedValue(preview());
    api.approve.mockResolvedValue({ id: "c1", version: 3, status: "sending", data: { queued: 1, skipped: 2, sendAt: "2027-05-01T00:00:00Z" } });
    const onApproved = vi.fn();
    const onClose = vi.fn();
    render({ onApproved, onClose });
    await waitFor(() => text().includes("Your pass, Pat Cruz"));
    expect(text()).toContain("Will receive a copy");
    expect(text()).toContain("Shared email2");
    expect(text()).toContain("To p•••@example.org");
    expect(text()).toContain("The person’s own QR pass is attached.");
    // Exclusions are listed first.
    const people = Array.from(document.querySelectorAll('[aria-label="Recipients"] li')).map((li) => li.textContent);
    expect(people[0]).toContain("Sam Reyes");
    expect(people[2]).toContain("Pat Cruz");

    click(button(/^Approve and send 1 copy$/));
    await waitFor(() => onApproved.mock.calls.length === 1);
    expect(api.approve).toHaveBeenCalledWith("c1", { previewDigest: "digest-1" }, 2, expect.any(String));
    expect(onClose).toHaveBeenCalled();
  }, 30_000);

  it("reloads the review when the audience changed, and approves only the new one", async () => {
    api.preview.mockResolvedValueOnce(preview()).mockResolvedValueOnce(
      preview({ digest: "digest-2", eligible: 2, excluded: 2, recipients: [...preview().data.recipients, { attendeeId: "a4", name: "Kim Lim", batch: 2002, address: "k•••@example.org", viaGroup: false }] }),
    );
    api.approve
      .mockRejectedValueOnce({ status: 409, code: "audience_changed", message: "The recipients or the message changed since your review." })
      .mockResolvedValueOnce({ id: "c1", version: 3, status: "sending", data: { queued: 2, skipped: 2, sendAt: "2027-05-01T00:00:00Z" } });
    const onApproved = vi.fn();
    render({ onApproved });
    await waitFor(() => !!button(/^Approve and send 1 copy$/));

    click(button(/^Approve and send 1 copy$/));
    await waitFor(() => text().includes("changed since this review"));
    // Not approved, and the review was read again: the button now names the new count.
    expect(onApproved).not.toHaveBeenCalled();
    await waitFor(() => !!button(/^Approve and send 2 copies$/) && !button(/^Approve and send 2 copies$/)!.disabled);
    expect(api.preview).toHaveBeenCalledTimes(2);
    expect(text()).toContain("Kim Lim");

    click(button(/^Approve and send 2 copies$/));
    await waitFor(() => onApproved.mock.calls.length === 1);
    expect(api.approve).toHaveBeenLastCalledWith("c1", { previewDigest: "digest-2" }, 2, expect.any(String));
  }, 30_000);

  it("won't approve when nobody can receive the message", async () => {
    api.preview.mockResolvedValue(preview({ eligible: 0, excluded: 1, recipients: [preview().data.recipients[1]], sample: undefined }));
    render();
    await waitFor(() => text().includes("Nobody can receive this message"));
    expect(button(/^Approve/)!.disabled).toBe(true);
    expect(api.approve).not.toHaveBeenCalled();
  }, 30_000);
});

describe("Communications helpers", () => {
  it("reads a picked time as Manila time and back", () => {
    expect(manilaToIso(dayjs("2027-05-10T09:30"))).toBe("2027-05-10T09:30:00+08:00");
    expect(isoToManila("2027-05-10T01:30:00Z").format("YYYY-MM-DD HH:mm")).toBe("2027-05-10 09:30");
  });

  it("builds the draft the API expects from the form", () => {
    const base = { subject: " Hi {name} ", body: "Body ", attachPass: true, timing: "now" as const };
    expect(toCampaignRequest({ ...base, template: "qr", audienceKind: "all", batch: 2002 })).toEqual({
      subject: "Hi {name}",
      body: "Body",
      audience: { kind: "all", batch: 2002 },
      attachPass: true,
      template: "qr",
    });
    // A pass never rides on news, and one person is never narrowed by batch.
    expect(toCampaignRequest({ ...base, template: "update", audienceKind: "individual", attendeeId: "a1", batch: 2002, timing: "later", sendAt: dayjs("2027-05-10T09:00") })).toEqual({
      subject: "Hi {name}",
      body: "Body",
      audience: { kind: "individual", attendeeId: "a1" },
      attachPass: false,
      sendAt: "2027-05-10T09:00:00+08:00",
      template: "update",
    });
    const stored = { kind: "pickup" as const, subject: "S", body: "B", audience: { kind: "ready" as const }, attachPass: false, sendAt: "2027-05-10T01:00:00.000Z", counts: {} };
    expect(toCampaignRequest(fromCampaign(stored))).toEqual({ subject: "S", body: "B", audience: { kind: "ready" }, attachPass: false, sendAt: "2027-05-10T09:00:00+08:00", template: "pickup" });
  });

  it("flags unknown tokens, groups reasons and words the copy counts", () => {
    expect(unknownToken("Hi {name}, ref {reference}")).toBeUndefined();
    expect(unknownToken("Your id is {id}")).toMatch(/^\{id\} isn’t a token/);
    expect(groupReasons(preview().data.recipients)).toEqual([{ reason: "Shared email", count: 2 }]);
    expect(countsText({ sent: 12, skipped: 3 })).toBe("12 sent · 3 skipped");
    expect(countsText({})).toBe("No copies yet");
  });
});
