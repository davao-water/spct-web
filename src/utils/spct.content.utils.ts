import type {
  IAnnouncementCategoryResponse,
  IAnnouncementListResponse,
  IAnnouncementResponse,
  IAnnouncementSummaryResponse,
} from "../models/data/public/announcement.response";
import type { IFaqTopicResponse } from "../models/data/public/faqs.response";
import type { IProgramEntryResponse, IProgramResponse, IProgramStatus } from "../models/data/public/program.response";
import type { ISponsorTierResponse } from "../models/data/public/sponsors.response";
import type {
  HomepagePart,
  IAnnouncementEntry,
  IHomepageEntry,
  IPublicContentResponse,
} from "../models/data/spct/spct.content.public.response";
import type { IEventHomeResponse } from "../models/data/spct/spct.public.response";
import { manilaDay } from "./spct.merch.utils";

/*
 * Published website content (GET /public/content) mapped onto the models the public pages were
 * built against in v1, so the pages themselves barely change. Bodies stay the Markdown subset
 * markdown.utils reads; nothing here turns them into HTML.
 */

/** "Event Day" → "event-day", "Check-In" → "check-in". */
export const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** "15:00" → "3:00 PM"; anything else as it came. */
export const clockLabel = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!m) return time;
  const hour = Number(m[1]);
  return `${hour % 12 || 12}:${m[2]} ${hour < 12 ? "AM" : "PM"}`;
};

// ─── Announcements ───────────────────────────────────────────────────────────

/** The id prefix that ends every announcement's address. */
const SLUG_ID_LENGTH = 8;

/**
 * The address of an announcement: its title, then the start of its id ("gate-opens-early-1a2b3c4d").
 * The id part is what finds it, so a link keeps working after the title is edited.
 */
export const announcementSlug = (entry: { id: string; title: string }) =>
  [slugify(entry.title), entry.id.slice(0, SLUG_ID_LENGTH).toLowerCase()].filter(Boolean).join("-");

/** An announcement card, plus whether staff pinned it (pinned ones come first). */
export interface IContentAnnouncementSummary extends IAnnouncementSummaryResponse {
  pinned: boolean;
}

const categoryOf = (entry: IAnnouncementEntry): IAnnouncementCategoryResponse => {
  const name = entry.group?.trim() || "General";
  return { slug: slugify(name) || "general", name };
};

const toAnnouncementSummary = (entry: IAnnouncementEntry): IContentAnnouncementSummary => ({
  id: entry.id,
  slug: announcementSlug(entry),
  category: categoryOf(entry),
  title: entry.title,
  summary: entry.summary ?? "",
  publishedAt: entry.publishedAt,
  pinned: !!entry.pin,
});

/** Categories in the order they first appear; the API already sends pinned first, then newest. */
export const toAnnouncementList = (content: IPublicContentResponse): IAnnouncementListResponse & { items: IContentAnnouncementSummary[] } => {
  const items = content.sections.announcements.map(toAnnouncementSummary);
  const categories = new Map<string, IAnnouncementCategoryResponse>();
  for (const item of items) if (!categories.has(item.category.slug)) categories.set(item.category.slug, item.category);
  return { categories: [...categories.values()], items };
};

/** One announcement by its address, with the two newest others; undefined when it isn't published. */
export const findAnnouncement = (
  content: IPublicContentResponse,
  slug: string,
): (IAnnouncementResponse & { pinned: boolean }) | undefined => {
  const all = content.sections.announcements;
  const idPart = slug.slice(slug.lastIndexOf("-") + 1).toLowerCase();
  const entry =
    all.find((e) => announcementSlug(e) === slug) ??
    (idPart.length === SLUG_ID_LENGTH ? all.find((e) => e.id.toLowerCase().startsWith(idPart)) : undefined);
  if (!entry) return undefined;
  const more = all
    .filter((e) => e.id !== entry.id)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
    .slice(0, 2)
    .map(toAnnouncementSummary);
  return { ...toAnnouncementSummary(entry), body: entry.body ?? "", more };
};

// ─── Program ─────────────────────────────────────────────────────────────────

/** How long the last item counts as "happening now" when nothing follows it. */
const LAST_ITEM_MS = 2 * 3_600_000;

/** The event's day in Manila ("2027-05-16"): program times are that day's clock. */
export const eventDay = (event: Pick<IEventHomeResponse, "startsAt">) => manilaDay(new Date(event.startsAt));

/** A program time on the event day as an instant. Manila keeps +08:00 all year. */
const programInstant = (day: string, time: string) => Date.parse(`${day}T${time}:00+08:00`);

/**
 * Each item's status from the clock: content has no live status, so an item is "now" from its
 * start until the next item starts (the last one for two hours), then "done". Nothing is ever
 * "cancelled": staff archive a dropped item and it leaves the program.
 */
const statusAt = (starts: number[], i: number, now: number): IProgramStatus => {
  const start = starts[i];
  if (Number.isNaN(start) || now < start) return "upcoming";
  const later = starts.filter((s) => s > start);
  const end = later.length ? Math.min(...later) : start + LAST_ITEM_MS;
  return now >= end ? "done" : "now";
};

/** The Program page's model: the event day (a bare date), the venue, and the items in staff order. */
export const toProgram = (
  content: IPublicContentResponse,
  event: Pick<IEventHomeResponse, "startsAt" | "venue">,
  now: number = Date.now(),
): IProgramResponse => {
  const day = eventDay(event);
  const entries = content.sections.program;
  const starts = entries.map((e) => programInstant(day, e.time));
  const items: IProgramEntryResponse[] = entries.map((e, i) => ({
    id: e.id,
    time: clockLabel(e.time),
    title: e.title,
    place: e.place ?? "",
    status: statusAt(starts, i, now),
    description: e.summary || undefined,
  }));
  return { startsAt: day, venue: event.venue, items };
};

/** The home page's short program: time, title and place. */
export const toProgramSummary = (content: IPublicContentResponse) =>
  content.sections.program.map((e) => ({ time: clockLabel(e.time), title: e.title, place: e.place ?? "" }));

// ─── Sponsors ────────────────────────────────────────────────────────────────

/** The tiers staff choose from, top first. */
export const SPONSOR_TIERS = ["Major", "Supporting", "Community"] as const;

/** Sponsors by tier, top tier first, each in staff order; empty tiers left out. */
export const toSponsorTiers = (content: IPublicContentResponse): ISponsorTierResponse[] => {
  const tiers: string[] = [...SPONSOR_TIERS];
  for (const e of content.sections.sponsors) if (!tiers.includes(e.group)) tiers.push(e.group);
  return tiers
    .map((name) => ({
      name,
      sponsors: content.sections.sponsors
        .filter((e) => e.group === name)
        .map((e) => ({ id: e.id, name: e.title, description: e.summary || undefined, websiteUrl: e.url })),
    }))
    .filter((tier) => tier.sponsors.length > 0);
};

// ─── FAQs ────────────────────────────────────────────────────────────────────

/**
 * An answer as one line for the inline reader: block marks ("## ", "- ", "1. ", "> ") dropped,
 * blocks joined by spaces; bold and links kept.
 */
export const answerLine = (body: string) =>
  body
    .split("\n")
    .map((line) => line.replace(/^(#{1,6}\s+|>\s?|\d+[.)]\s+|[-*•]\s+)/, "").trim())
    .filter(Boolean)
    .join(" ");

/** Questions by topic, topics in the order they first appear; empty topics never appear. */
export const toFaqTopics = (content: IPublicContentResponse): IFaqTopicResponse[] => {
  const topics = new Map<string, IFaqTopicResponse>();
  for (const e of content.sections.faqs) {
    const name = e.group?.trim() || "General";
    if (!topics.has(name)) topics.set(name, { name, items: [] });
    topics.get(name)!.items.push({ id: e.id, question: e.title, answer: answerLine(e.body ?? "") });
  }
  return [...topics.values()];
};

// ─── Contact ─────────────────────────────────────────────────────────────────

export interface IContactLink {
  kind: "email" | "phone" | "web";
  href: string;
  label: string;
}

export interface IContactCard {
  id: string;
  name: string;
  /** The body as one line for the inline reader (bold and links kept). */
  detail: string;
  links: IContactLink[];
}

export interface ICommitteeGroup {
  /** The committee or position. */
  name: string;
  members: { id: string; name: string; note: string }[];
}

const hostOf = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
};

/** The Contact page: who to reach and how, and the committee grouped by committee or position. */
export const toContact = (content: IPublicContentResponse): { contacts: IContactCard[]; committee: ICommitteeGroup[] } => {
  const contacts = content.sections.contact.map((e): IContactCard => ({
    id: e.id,
    name: e.title,
    detail: answerLine(e.body ?? ""),
    links: [
      ...(e.email ? [{ kind: "email" as const, href: `mailto:${e.email}`, label: e.email }] : []),
      ...(e.phone ? [{ kind: "phone" as const, href: `tel:${e.phone.replace(/[^\d+]/g, "")}`, label: e.phone }] : []),
      ...(e.url ? [{ kind: "web" as const, href: e.url, label: hostOf(e.url) }] : []),
    ],
  }));
  const groups = new Map<string, ICommitteeGroup>();
  for (const e of content.sections.committee) {
    const name = e.group?.trim() || "Committee";
    if (!groups.has(name)) groups.set(name, { name, members: [] });
    groups.get(name)!.members.push({ id: e.id, name: e.title, note: e.summary });
  }
  return { contacts, committee: [...groups.values()] };
};

// ─── Homepage ────────────────────────────────────────────────────────────────

export const homepageEntry = (content: IPublicContentResponse): IHomepageEntry | undefined => content.sections.homepage[0];

/** Whether staff hid this homepage part. */
export const isHomepagePartHidden = (content: IPublicContentResponse | undefined, part: HomepagePart) =>
  !!content && (homepageEntry(content)?.hidden ?? []).includes(part);

/** "Balik. Magkita. Magsadya." → ["Balik.", "Magkita.", "Magsadya."]: the hero's three words. */
export const splitTag = (tag: string) =>
  tag
    .split(/(?<=[.!?])\s+/)
    .map((word) => word.trim())
    .filter(Boolean);
