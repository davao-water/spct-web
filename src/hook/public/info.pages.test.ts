import { describe, expect, it } from "vitest";
import { buildBatchesView, filterBatches } from "./batches.hook";
import { buildFaqsView, topicKey } from "./faqs.hook";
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
