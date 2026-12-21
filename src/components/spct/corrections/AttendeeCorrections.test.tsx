import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfigProvider } from "antd";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IAttendeeDetailsResponse, SpctPermission } from "../../../models/data/spct/spct.staff.response";
import { registrationsDuplicatesPath } from "../../../routes/common/main.route";
import { buildThemeConfig } from "../../../store/common/theme.store";
import { spctApi } from "../../../utils/spct.http.utils";
import AttendeeDrawer from "../AttendeeDrawer";

const staff = vi.hoisted(() => ({ profile: vi.fn(), attendee: vi.fn(), reissuePass: vi.fn(), undoCheckIn: vi.fn() }));
const corrections = vi.hoisted(() => ({ correctName: vi.fn(), cancel: vi.fn(), restore: vi.fn() }));

vi.mock("../../../services/data/spct/spct.staff.services", () => ({ SpctStaffServices: staff }));
vi.mock("../../../services/data/spct/spct.corrections.services", () => ({ SpctCorrectionServices: corrections }));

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

const details = (over: Partial<IAttendeeDetailsResponse> = {}): IAttendeeDetailsResponse => ({
  name: { first: "Ana", last: "Abelana", middle: "Santos" },
  displayName: "Ana Abelana",
  batch: 1998,
  status: "active",
  organizer: false,
  registeredAt: "2027-01-10T01:00:00Z",
  group: { id: "g1", reference: "SPCT-AAAA-BBBB", source: "online", contactName: "Ben Cruz" },
  pass: { issuedAt: "2027-01-10T01:00:00Z" },
  attendance: [],
  pendingDuplicates: 0,
  ...over,
});

const withPermissions = (permissions: SpctPermission[]) =>
  staff.profile.mockResolvedValue({ name: "Rehearsal Admin", roles: ["registrar"], permissions, batches: [] });

const text = () => document.body.textContent ?? "";

const waitFor = async (check: () => boolean, timeoutMs = 8000) => {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Timed out waiting. Screen: ${text().slice(0, 1500)}`);
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
  }
};

const render = () => {
  const router = createMemoryRouter([{ path: "/", element: <AttendeeDrawer attendeeId="a1" onClose={() => {}} /> }]);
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

const buttons = (scope: ParentNode | undefined = document) => Array.from(scope?.querySelectorAll<HTMLButtonElement>("button") ?? []);
const buttonIn = (selector: string, label: string) => {
  const scopes = Array.from(document.querySelectorAll(selector));
  return buttons(scopes[scopes.length - 1]).find((b) => b.textContent?.trim() === label);
};
const click = (el: HTMLElement | undefined) => {
  if (!el) throw new Error(`No such button. Screen: ${text().slice(0, 1500)}`);
  act(() => el.click());
};

const type = (el: HTMLInputElement | HTMLTextAreaElement | null, value: string) => {
  if (!el) throw new Error(`No such field. Screen: ${text().slice(0, 1500)}`);
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

/** The drawer has loaded the full record. */
const loaded = async () => {
  render();
  await waitFor(() => text().includes("Full name") && staff.profile.mock.calls.length > 0);
  // The profile (permissions) may land just after the record.
  await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
};

beforeEach(() => {
  vi.clearAllMocks();
  withPermissions(["registrations", "edit"]);
  staff.attendee.mockResolvedValue({ id: "a1", version: 4, data: details() });
});

describe("Staff corrections in the registration drawer", () => {
  it("hides every correction without the edit permission", async () => {
    withPermissions(["registrations", "dashboard"]);
    await loaded();
    for (const label of ["Correct name", "Cancel registration", "Restore registration"]) {
      expect(buttonIn(".ant-drawer", label)).toBeUndefined();
    }
  }, 30_000);

  it("corrects the name with the record's version and points to Duplicates when it now matches someone", async () => {
    corrections.correctName.mockResolvedValue({ id: "a1", version: 5, status: "active", data: { changed: ["last"], reviews: 1 } });
    await loaded();
    click(buttonIn(".ant-drawer", "Correct name"));
    await waitFor(() => !!document.querySelector<HTMLInputElement>("#correct-name_last"));
    expect(document.querySelector<HTMLInputElement>("#correct-name_first")!.value).toBe("Ana");
    // Every field is labelled.
    expect(document.querySelector('label[for="correct-name_last"]')?.textContent).toBe("Last name");

    type(document.querySelector<HTMLInputElement>("#correct-name_last"), "Abellana");
    click(buttonIn(".ant-modal", "Save name"));
    await waitFor(() => corrections.correctName.mock.calls.length === 1);

    const [id, body, version, key] = corrections.correctName.mock.calls[0];
    expect(id).toBe("a1");
    expect(body).toEqual({ first: "Ana", last: "Abellana", middle: "Santos" });
    expect(version).toBe(4);
    expect(typeof key).toBe("string");

    await waitFor(() => text().includes("Name corrected — now waiting in Duplicates"));
    expect(text()).toContain("The pass stays valid: the QR carries no name.");
    const link = Array.from(document.querySelectorAll("a")).find((a) => a.textContent === "Open Duplicates");
    expect(link?.getAttribute("href")).toBe(registrationsDuplicatesPath);
  }, 30_000);

  it("puts the API's field errors on the name fields and keeps the dialog on a stale version", async () => {
    corrections.correctName.mockRejectedValueOnce({ status: 422, code: "invalid", message: "Check the fields.", fields: { ".first": "Use letters, spaces, hyphens, apostrophes and periods." } });
    corrections.correctName.mockRejectedValueOnce({ status: 412, code: "stale", message: "This record changed since you opened it." });
    await loaded();
    click(buttonIn(".ant-drawer", "Correct name"));
    await waitFor(() => !!document.querySelector("#correct-name_first"));

    click(buttonIn(".ant-modal", "Save name"));
    await waitFor(() => text().includes("Use letters, spaces, hyphens, apostrophes and periods."));
    expect(document.querySelector("#correct-name_first")?.getAttribute("aria-invalid")).toBe("true");

    click(buttonIn(".ant-modal", "Save name"));
    await waitFor(() => text().includes("This record changed since you opened it"));
    expect(buttonIn(".ant-modal", "Reload")).toBeDefined();
  }, 30_000);

  it("sends PATCH with If-Match and an Idempotency-Key", async () => {
    const real = await vi.importActual<typeof import("../../../services/data/spct/spct.corrections.services")>(
      "../../../services/data/spct/spct.corrections.services",
    );
    const patch = vi.spyOn(spctApi, "patch").mockResolvedValue({ data: { id: "a1", version: 5, status: "active", data: { changed: [], reviews: 0 } } });
    await real.SpctCorrectionServices.correctName("a1", { first: "Ana", last: "Abellana" }, 4, "k1");
    expect(patch).toHaveBeenCalledWith("/attendees/a1", { first: "Ana", last: "Abellana" }, { headers: { "Idempotency-Key": "k1", "If-Match": '"4"' } });
    patch.mockRestore();
  });

  it("asks for a reason before cancelling, and explains a check-in that must be undone first", async () => {
    corrections.cancel.mockRejectedValue({
      status: 409,
      code: "already_arrived",
      message: "This person has checked in. Undo the check-in first if it was a mistake.",
    });
    await loaded();
    expect(buttonIn(".ant-drawer", "Restore registration")).toBeUndefined();
    click(buttonIn(".ant-drawer", "Cancel registration"));
    await waitFor(() => !!document.querySelector(".ant-modal textarea"));
    expect(text()).toContain("pass is revoked");
    expect(buttonIn(".ant-modal", "Keep registration")).toBeDefined();

    click(buttonIn(".ant-modal", "Cancel registration"));
    await waitFor(() => text().includes("Say why; it goes in the audit log."));
    expect(corrections.cancel).not.toHaveBeenCalled();

    type(document.querySelector<HTMLTextAreaElement>(".ant-modal textarea"), "Registered twice by mistake");
    click(buttonIn(".ant-modal", "Cancel registration"));
    await waitFor(() => corrections.cancel.mock.calls.length === 1);
    expect(corrections.cancel.mock.calls[0].slice(0, 3)).toEqual(["a1", { reason: "Registered twice by mistake" }, 4]);

    await waitFor(() => text().includes("Ana Abelana has checked in"));
    expect(text()).toContain("Check-in → Arrivals");
    expect(text()).toContain("permission to undo");
  }, 30_000);

  it("offers restore only for a cancelled registration and reports the new pass", async () => {
    staff.attendee.mockResolvedValue({ id: "a1", version: 9, data: details({ status: "cancelled", pass: undefined }) });
    corrections.restore.mockResolvedValue({ id: "a1", version: 10, status: "active", data: { status: "active", pass: true } });
    await loaded();
    expect(buttonIn(".ant-drawer", "Cancel registration")).toBeUndefined();
    click(buttonIn(".ant-drawer", "Restore registration"));
    await waitFor(() => !!document.querySelector(".ant-modal textarea"));
    type(document.querySelector<HTMLTextAreaElement>(".ant-modal textarea"), "Cancelled by mistake");
    click(buttonIn(".ant-modal", "Restore registration"));
    await waitFor(() => corrections.restore.mock.calls.length === 1);
    expect(corrections.restore.mock.calls[0].slice(0, 3)).toEqual(["a1", { reason: "Cancelled by mistake" }, 9]);

    await waitFor(() => text().includes("Registration restored with a new pass"));
    expect(text()).toContain("The old QR stays cancelled.");
    expect(text()).toContain("My registration");
  }, 30_000);

  it("says a restored registration with a matching name waits in Duplicates, and a full group can't be restored", async () => {
    staff.attendee.mockResolvedValue({ id: "a1", version: 9, data: details({ status: "cancelled", pass: undefined }) });
    corrections.restore
      .mockRejectedValueOnce({ status: 409, code: "classmate_limit", message: "This group already has the most classmates allowed (10)." })
      .mockResolvedValueOnce({ id: "a1", version: 10, status: "review", data: { status: "review", pass: false } });
    await loaded();
    click(buttonIn(".ant-drawer", "Restore registration"));
    await waitFor(() => !!document.querySelector(".ant-modal textarea"));
    type(document.querySelector<HTMLTextAreaElement>(".ant-modal textarea"), "Cancelled by mistake");
    click(buttonIn(".ant-modal", "Restore registration"));
    await waitFor(() => text().includes("This group already has the most classmates allowed (10)."));

    click(buttonIn(".ant-modal", "Restore registration"));
    await waitFor(() => text().includes("Restored — waiting in Duplicates"));
    expect(text()).toContain("there's no pass yet");
  }, 30_000);
});
