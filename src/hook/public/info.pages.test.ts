import { describe, expect, it } from "vitest";
import { buildBatchesView, filterBatches } from "./batches.hook";
import { buildFaqsView, topicKey } from "./faqs.hook";
import { buildHomeView } from "./home.hook";
import type { IEventHomeResponse } from "../../models/data/spct/spct.public.response";
import type { IPublicContentResponse } from "../../models/data/spct/spct.content.public.response";
import { buildProgramView } from "./program.hook";
import { buildTierViews, initialsOf } from "./sponsors.hook";

describe("program view", () => {
  const view = buildProgramView({
    startsAt: "2027-05-16",
    venue: "SPCT Gymnasium",
    items: [
      { id: "1", time: "3:00 PM", title: "Check-in", place: "Gate", status: "done" },
      { id: "2", time: "9:00 PM", title: "Grand raffle", place: "Main stage", status: "upcoming" },
      { id: "3", time: "9:30 PM", title: "Raffle encore", place: "Main stage", status: "cancelled" },
    ],
  });

  it("dates the hero and the timeline", () => {
    expect(view.date).toBe("Sun, 16 May 2027");
    expect(view.venue).toBe("SPCT Gymnasium");
    expect(view.day).toBe("Sunday, 16 May");
  });

  it("labels each status", () => {
    expect(view.items.map((i) => i.statusLabel)).toEqual(["Completed", "Upcoming", "Cancelled"]);
  });

  it("takes the raffle time from items that still happen", () => {
    expect(view.reminders[2]).toBe("Stay until 9:00 PM for the grand raffle.");
  });
});

describe("batches view", () => {
  // As the API sends them: every year, newest first, empty years included.
  const view = buildBatchesView([
    { batch: 2027, registered: 0, present: 0 },
    { batch: 2020, registered: 12, present: 2 },
    { batch: 2005, registered: 48, present: 40 },
    { batch: 2002, registered: 57, present: 51 },
    { batch: 2001, registered: 0, present: 0 },
    { batch: 1998, registered: 54, present: 49 },
  ]);

  it("ranks the years with registrations, most first, and counts them for the hero", () => {
    expect(view.rows.map((r) => r.batch)).toEqual([2002, 1998, 2005, 2020]);
    expect(view.overline).toBe("171 alumni · 4 batches");
  });

  it("stands the podium second, first, third", () => {
    expect(view.podium.map((r) => r.rank)).toEqual([2, 1, 3]);
  });

  it("measures bars against the top batch and medals the top three", () => {
    expect(view.rows[2]).toMatchObject({ width: "84%", medal: "bronze" });
    expect(view.rows[3].medal).toBeUndefined();
  });

  it("finds a year by any of its digits, keeping its rank", () => {
    expect(filterBatches(view.rows, "02").map((r) => [r.batch, r.rank])).toEqual([
      [2002, 1],
      [2020, 4],
    ]);
    expect(filterBatches(view.rows, "batch")).toHaveLength(4);
  });
});

describe("sponsors view", () => {
  it("gives the top tier cards, the next logos and the rest names", () => {
    const tiers = buildTierViews(
      ["Gold", "Silver", "Bronze", "Friends"].map((name, i) => ({ name, sponsors: [{ id: String(i), name: "A" }] })),
    );
    expect(tiers.map((t) => [t.layout, t.tone])).toEqual([
      ["featured", "gold"],
      ["cards", "silver"],
      ["names", "bronze"],
      ["names", "maroon"],
    ]);
    expect(tiers[0].countLabel).toBe("1 sponsor");
  });

  it("stands in initials for a missing logo", () => {
    expect(initialsOf("Petrean Builders")).toBe("PB");
    expect(initialsOf("Batch 2002 Alumni")).toBe("B2");
  });
});

describe("faqs view", () => {
  const topics = [
    { name: "Registration", items: [{ id: "1", question: "Who?", answer: "Any **alumnus**." }] },
    { name: "Check-In", items: [{ id: "2", question: "Gate?", answer: "Show your pass." }, { id: "3", question: "Lost?", answer: "Ask." }] },
  ];

  it("makes a URL key of a topic", () => {
    expect(topicKey("Check-In")).toBe("check-in");
    expect(topicKey("Event Day")).toBe("event-day");
  });

  it("counts every topic and filters to the picked one", () => {
    const all = buildFaqsView(topics, "");
    expect(all.chips.map((c) => [c.label, c.count, c.active])).toEqual([
      ["All topics", 3, true],
      ["Registration", 1, false],
      ["Check-In", 2, false],
    ]);
    expect(buildFaqsView(topics, "check-in").groups.map((g) => g.name)).toEqual(["Check-In"]);
  });

  it("falls back to all topics for an unknown one", () => {
    expect(buildFaqsView(topics, "nope").groups).toHaveLength(2);
  });

  it("reads bold and links in answers", () => {
    expect(buildFaqsView(topics, "").groups[0].items[0].answer).toContainEqual({ kind: "bold", text: "alumnus" });
  });
});

describe("home view", () => {
  const event = {
    slug: "homecoming-2027",
    title: "74th Grand Alumni Homecoming",
    venue: "Saint Peter’s College of Toril",
    startsAt: "2027-05-16T07:00:00.000Z",
    zone: "Asia/Manila",
    timeConfirmed: false,
    host: { batch: 2002, label: "DosMildos" },
    batches: { min: 1948, max: 2027 },
    slogan: "MANAGLAHI MAN ANG DALAN, USA’G GIGIKANAN.",
    state: "live",
    open: { registration: true, walkIn: false, gate: false },
    classmateLimit: 10,
    consentVersion: "draft-1",
    admissionCentavos: 0,
  } as IEventHomeResponse;
  const batches = [
    { batch: 2005, registered: 3, present: 0 },
    { batch: 2002, registered: 5, present: 0 },
    { batch: 1998, registered: 0, present: 0 },
  ];
  const entry = { position: 1, body: "", summary: "", publishedAt: "2026-12-01T00:00:00.000Z" };
  const content = {
    sections: {
      homepage: [
        { ...entry, id: "h", section: "homepage", title: "Home", line1: "One road,", line2: "one home.", tag: "Balik. Magkita.", cta: "Come home", hidden: ["program", "time"] },
      ],
      announcements: [],
      program: [{ ...entry, id: "p", section: "program", title: "Opening", time: "17:00", place: "Gym" }],
      sponsors: [],
      merchandise: [
        {
          ...entry,
          id: "m",
          section: "merchandise",
          title: "Take a piece of SPCT home.",
          productId: "x",
          product: { id: "x", name: "Complete bundle", code: "SPCT-01", category: "Bundles", price: 500000 },
        },
      ],
      faqs: [],
      gallery: [],
      committee: [],
      contact: [],
      sharing: [],
    },
  } as unknown as IPublicContentResponse;

  it("takes the hero's words from the homepage entry", () => {
    const view = buildHomeView({ event, batches, content });
    expect(view.title.wide.lines).toEqual(["“One road,", "one home.”"]);
    expect(view.pillars).toEqual(["Balik.", "Magkita."]);
    expect(view.cta).toBe("COME HOME");
    expect(view.whenLong).toBe("Sunday, 16 May 2027");
  });

  it("falls back to the event's slogan without content", () => {
    const view = buildHomeView({ event });
    expect(view.title.wide.lines).toEqual(["“MANAGLAHI MAN ANG DALAN,", "USA’G GIGIKANAN.”"]);
    expect(view.show).toMatchObject({ countdown: true, program: false, merch: false, sponsors: false });
  });

  it("hides what staff hid and counts the batches", () => {
    const view = buildHomeView({ event, batches, content });
    expect(view.show).toMatchObject({ countdown: false, program: false, podium: true, merch: true, news: true });
    expect(view.merch[0].product).toMatch(/^Complete bundle · ₱5,000/);
    expect(view.stats.map((s) => s.value)).toEqual([8, 2, 80]);
    expect(view.podium.map((p) => p.batch)).toEqual([2005, 2002]);
  });
});
