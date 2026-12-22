import { describe, expect, it } from "vitest";
import type { IEventSettings } from "../../../models/data/spct/spct.settings.response";
import { availability, changedFields, fromServerField, fromWall, toForm, toPatch, toWall, validate } from "./settings.utils";

const saved: IEventSettings = {
  event: {
    title: "74th Grand Alumni Homecoming",
    venue: "Saint Peter's College of Toril",
    startsAt: "2027-05-16T07:00:00.000Z",
    zone: "Asia/Manila",
    state: "live",
    hostBatch: 2002,
    hostLabel: "DosMildos",
    minBatch: 1948,
    maxBatch: 2027,
    nextStates: ["closed"],
  },
  settings: {
    online: true,
    walk: true,
    gate: true,
    sales: false,
    draw: false,
    wall: false,
    require_checkin: true,
    repeat_winners: false,
    time_unconfirmed: true,
    // 23:30 on 1 March in Manila is still 1 March there, though 15:30 UTC.
    online_from: "2027-03-01T15:30:00.000Z",
    online_until: null,
    sales_from: null,
    sales_until: null,
    payment_methods: ["gcash", "cash"],
    low_stock: 5,
    classmate_limit: 10,
    consent_version: "2027-01",
    slogan: null,
    theme: "Mindanaoan",
  },
};

describe("event settings", () => {
  it("reads instants as Manila wall time and sends them back with the +08:00 offset", () => {
    expect(toWall("2027-03-01T15:30:00.000Z")).toBe("2027-03-01T23:30");
    expect(toWall("2027-03-01T16:30:00.000Z")).toBe("2027-03-02T00:30");
    expect(fromWall("2027-03-02T00:30")).toBe("2027-03-02T00:30:00+08:00");
    expect(Date.parse(fromWall(toWall(saved.event.startsAt)))).toBe(Date.parse(saved.event.startsAt));
    const form = toForm(saved);
    expect(form).toMatchObject({ startDate: "2027-05-16", startTime: "15:00", online_from: "2027-03-01T23:30", online_until: "", slogan: "" });
  });

  it("sends only what changed: trimmed text, null for a cleared window or text, methods in a fixed order", () => {
    const before = toForm(saved);
    expect(changedFields(before, { ...before, title: "  74th Grand Alumni Homecoming ", payment_methods: ["cash", "gcash"] })).toEqual([]);
    expect(toPatch(before, before)).toEqual({});

    const after = { ...before, draw: true, venue: " SPC Gym ", online_from: "", theme: "  ", payment_methods: ["gcash", "bank", "cash"] as typeof before.payment_methods };
    expect(toPatch(before, after)).toEqual({
      event: { venue: "SPC Gym" },
      settings: { draw: true, online_from: null, theme: null, payment_methods: ["cash", "gcash", "bank"] },
    });
    // Changing either half of the start sends the whole instant.
    expect(toPatch(before, { ...before, startTime: "16:30" })).toEqual({ event: { startsAt: "2027-05-16T16:30:00+08:00" } });
  });

  it("checks before review what the server would refuse", () => {
    const form = toForm(saved);
    expect(validate(form)).toEqual({});
    expect(
      validate({ ...form, title: " ", classmate_limit: 0, low_stock: 1.5, payment_methods: [], sales_from: "2027-04-02T10:00", sales_until: "2027-04-02T09:00" }),
    ).toEqual({
      title: "Enter the event name.",
      classmate_limit: "Use a whole number from 1 to 100.",
      low_stock: "Use a whole number from 0 to 1000.",
      payment_methods: "Choose at least one payment method.",
      sales_until: "Choose a time after the opening.",
    });
  });

  it("maps the API's field names onto the screen's, and ignores unknown ones", () => {
    expect(fromServerField("event.startsAt")).toBe("startDate");
    expect(fromServerField("settings.low_stock")).toBe("low_stock");
    expect(fromServerField("settings.title")).toBeUndefined();
    expect(fromServerField("settings.nonsense")).toBeUndefined();
  });

  it("says what is open from the saved switches, windows and event state", () => {
    const before = Date.parse("2027-03-01T15:00:00.000Z");
    const after = Date.parse("2027-03-01T16:00:00.000Z");
    expect(availability(saved, before)[0]).toMatchObject({ key: "registration", open: false });
    expect(availability(saved, after)[0]).toMatchObject({ key: "registration", open: true, why: "No closing time set" });
    expect(availability(saved, after)[2]).toMatchObject({ key: "orders", open: false, why: "Switched off" });
    expect(availability({ ...saved, event: { ...saved.event, state: "closed" } }, after).every((a) => !a.open)).toBe(true);
  });
});
