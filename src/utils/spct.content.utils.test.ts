import { describe, expect, it } from "vitest";
import type { IPublicContentResponse } from "../models/data/spct/spct.content.public.response";
import {
  announcementSlug,
  answerLine,
  clockLabel,
  findAnnouncement,
  isHomepagePartHidden,
  splitTag,
  toAnnouncementList,
  toContact,
  toFaqTopics,
  toProgram,
  toSponsorTiers,
} from "./spct.content.utils";

const base = (id: string, section: string, title: string, body = "", publishedAt = "2026-12-01T00:00:00.000Z") => ({
  id,
  section,
  position: 1,
  title,
  body,
  summary: body.replace(/\*\*|\[|\]\([^)]*\)/g, ""),
  publishedAt,
});

/** As GET /public/content answers (data.sections), shaped like the rehearsal's sample content. */
const content = {
  sections: {
    homepage: [
      {
        ...base("h0000000-0000-4000-8000-000000000000", "homepage", "74th Grand Alumni Homecoming"),
        line1: "Managlahi man ang dalan,",
        line2: "usa’g gigikanan.",
        tag: "Balik. Magkita. Magsadya.",
        cta: "Register now",
        hidden: ["gallery", "sponsors"],
      },
    ],
    // The API's order: pinned first, then newest.
    announcements: [
      { ...base("a1b2c3d4-0000-4000-8000-000000000001", "announcements", "Registration is free", "Admission is **free**.", "2026-12-01T00:00:00.000Z"), group: "Registration", pin: true },
      { ...base("b2c3d4e5-0000-4000-8000-000000000002", "announcements", "Plan your arrival", "Check-in at 3 PM.", "2026-12-10T00:00:00.000Z"), group: "Event day", pin: false },
      { ...base("c3d4e5f6-0000-4000-8000-000000000003", "announcements", "Gather your batch", "", "2026-12-05T00:00:00.000Z"), group: "Registration", pin: false },
    ],
    program: [
      { ...base("p1", "program", "Registration and check-in"), time: "15:00", place: "Gate" },
      { ...base("p2", "program", "Opening program", "Welcome remarks."), time: "17:00", place: "Gym" },
      { ...base("p3", "program", "Grand raffle"), time: "21:00", place: "" },
    ],
    sponsors: [
      { ...base("s1", "sponsors", "Toril Print Hub"), group: "Supporting" },
      { ...base("s2", "sponsors", "Petrean Builders", "Builders since 1990."), group: "Major", url: "https://petrean.example.org" },
    ],
    merchandise: [],
    faqs: [
      { ...base("f1", "faqs", "When is it?", "## When\n\n- Sunday\n- **May 16**"), group: "Event" },
      { ...base("f2", "faqs", "Is it free?", "Yes. See [FAQs](/spct/alumni/faqs)."), group: "Registration" },
      { ...base("f3", "faqs", "Where?", "At SPCT."), group: "Event" },
    ],
    gallery: [],
    committee: [
      { ...base("m1", "committee", "DosMildos", "Batch 2002"), group: "Host committee" },
      { ...base("m2", "committee", "Ana Cruz"), group: "Host committee" },
    ],
    contact: [
      { ...base("c1", "contact", "Alumni office", "Toril, **Davao City**"), email: "alumni@spct.example.org", phone: "+63 82 123 4567", url: "https://www.facebook.com/spct" },
    ],
    sharing: [],
  },
} as unknown as IPublicContentResponse;

describe("announcements", () => {
  it("keeps the API's order and lists categories as they first appear", () => {
    const list = toAnnouncementList(content);
    expect(list.items.map((i) => i.title)).toEqual(["Registration is free", "Plan your arrival", "Gather your batch"]);
    expect(list.items[0]).toMatchObject({ pinned: true, category: { slug: "registration", name: "Registration" }, summary: "Admission is free." });
    expect(list.categories).toEqual([
      { slug: "registration", name: "Registration" },
      { slug: "event-day", name: "Event day" },
    ]);
  });

  it("addresses each by its title and id, and finds it again after a title edit", () => {
    const first = content.sections.announcements[0];
    expect(announcementSlug(first)).toBe("registration-is-free-a1b2c3d4");
    expect(findAnnouncement(content, "registration-is-free-a1b2c3d4")?.body).toBe("Admission is **free**.");
    expect(findAnnouncement(content, "old-title-a1b2c3d4")?.title).toBe("Registration is free");
    expect(findAnnouncement(content, "nothing-here-ffffffff")).toBeUndefined();
  });

  it("offers the two newest others to read next", () => {
    expect(findAnnouncement(content, "gather-your-batch-c3d4e5f6")?.more.map((m) => m.title)).toEqual([
      "Plan your arrival",
      "Registration is free",
    ]);
  });
});

describe("program", () => {
  const event = { startsAt: "2027-05-16T07:00:00.000Z", venue: "Saint Peter’s College of Toril" };

  it("labels times and dates the event day in Manila", () => {
    const program = toProgram(content, event, Date.parse("2027-01-01T00:00:00+08:00"));
    expect(program.startsAt).toBe("2027-05-16");
    expect(program.items.map((i) => i.time)).toEqual(["3:00 PM", "5:00 PM", "9:00 PM"]);
    expect(program.items.every((i) => i.status === "upcoming")).toBe(true);
    expect(program.items[1].description).toBe("Welcome remarks.");
  });

  it("follows the clock on the night", () => {
    const at = (time: string) => toProgram(content, event, Date.parse(`2027-05-16T${time}:00+08:00`)).items.map((i) => i.status);
    expect(at("16:00")).toEqual(["now", "upcoming", "upcoming"]);
    expect(at("21:30")).toEqual(["done", "done", "now"]);
    expect(at("23:30")).toEqual(["done", "done", "done"]);
  });

  it("reads 24-hour times", () => {
    expect(clockLabel("00:30")).toBe("12:30 AM");
    expect(clockLabel("12:00")).toBe("12:00 PM");
  });
});

describe("sponsors", () => {
  it("puts tiers top first and leaves empty ones out", () => {
    const tiers = toSponsorTiers(content);
    expect(tiers.map((t) => t.name)).toEqual(["Major", "Supporting"]);
    expect(tiers[0].sponsors[0]).toEqual({
      id: "s2",
      name: "Petrean Builders",
      description: "Builders since 1990.",
      websiteUrl: "https://petrean.example.org",
    });
  });
});

describe("faqs", () => {
  it("groups questions by topic in the order topics first appear", () => {
    const topics = toFaqTopics(content);
    expect(topics.map((t) => [t.name, t.items.length])).toEqual([
      ["Event", 2],
      ["Registration", 1],
    ]);
    expect(topics[1].items[0]).toEqual({ id: "f2", question: "Is it free?", answer: "Yes. See [FAQs](/spct/alumni/faqs)." });
  });

  it("reads a multi-block answer as one line, keeping bold and links", () => {
    expect(answerLine("## When\n\n- Sunday\n- **May 16**\n\n> Bring your pass")).toBe("When Sunday **May 16** Bring your pass");
  });
});

describe("contact and homepage", () => {
  it("gathers ways to reach the office and groups the committee", () => {
    const { contacts, committee } = toContact(content);
    expect(contacts[0].links).toEqual([
      { kind: "email", href: "mailto:alumni@spct.example.org", label: "alumni@spct.example.org" },
      { kind: "phone", href: "tel:+63821234567", label: "+63 82 123 4567" },
      { kind: "web", href: "https://www.facebook.com/spct", label: "facebook.com" },
    ]);
    expect(committee).toEqual([
      {
        name: "Host committee",
        members: [
          { id: "m1", name: "DosMildos", note: "Batch 2002" },
          { id: "m2", name: "Ana Cruz", note: "" },
        ],
      },
    ]);
  });

  it("knows which homepage parts staff hid", () => {
    expect(isHomepagePartHidden(content, "sponsors")).toBe(true);
    expect(isHomepagePartHidden(content, "program")).toBe(false);
    expect(isHomepagePartHidden(undefined, "sponsors")).toBe(false);
  });

  it("splits the greeting into the hero's words", () => {
    expect(splitTag("Balik. Magkita. Magsadya.")).toEqual(["Balik.", "Magkita.", "Magsadya."]);
    expect(splitTag("Welcome home")).toEqual(["Welcome home"]);
  });
});
