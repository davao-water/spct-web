import dayjs, { type Dayjs } from "dayjs";
import type { IStatusTone } from "../../components/common/status/StatusPill";
import type { ContentSection, ContentState, IContentPayload } from "../../models/data/spct/spct.content.request";
import type { RevisionState } from "../../models/data/spct/spct.content.response";
import { MANILA } from "../../utils/spct.merch.utils";

/**
 * What the Website content screen knows about each section and the pure rules its editor follows.
 * The server (content.ts readPayload) is the authority; these only shape the form and the payload.
 */

export interface ISectionInfo {
  key: ContentSection;
  /** The switcher's label. */
  label: string;
  /** One entry, as in "Add announcement". */
  noun: string;
  titleLabel: string;
  bodyLabel: string;
  /** One entry only: edited, never added twice, archived or expired. */
  singleton?: boolean;
}

export const SECTIONS: ISectionInfo[] = [
  { key: "homepage", label: "Homepage", noun: "homepage", titleLabel: "Event heading", bodyLabel: "Invitation text", singleton: true },
  { key: "announcements", label: "Announcements", noun: "announcement", titleLabel: "Headline", bodyLabel: "Description" },
  { key: "program", label: "Program", noun: "activity", titleLabel: "Activity", bodyLabel: "Description" },
  { key: "sponsors", label: "Sponsors", noun: "sponsor", titleLabel: "Sponsor name", bodyLabel: "Description" },
  { key: "merchandise", label: "Merchandise", noun: "featured product", titleLabel: "Feature headline", bodyLabel: "Description" },
  { key: "faqs", label: "FAQs", noun: "question", titleLabel: "Question", bodyLabel: "Answer" },
  { key: "gallery", label: "Gallery", noun: "video", titleLabel: "Caption", bodyLabel: "Description" },
  { key: "committee", label: "Committee", noun: "committee member", titleLabel: "Name", bodyLabel: "Description" },
  { key: "contact", label: "Contact", noun: "contact", titleLabel: "Venue or office", bodyLabel: "Description" },
  { key: "sharing", label: "SEO & sharing", noun: "sharing settings", titleLabel: "Page title", bodyLabel: "Search and sharing description", singleton: true },
];

export const sectionInfo = (key: ContentSection) => SECTIONS.find((s) => s.key === key) ?? SECTIONS[0];

export const isSection = (value: string | null): value is ContentSection => !!value && SECTIONS.some((s) => s.key === value);

/** The homepage parts staff may hide (content.ts HOMEPAGE_PARTS), with the design's names. */
export const HOMEPAGE_PARTS: { key: string; label: string }[] = [
  { key: "time", label: "Countdown" },
  { key: "batches", label: "Batch roll call" },
  { key: "program", label: "Program" },
  { key: "merch-feature", label: "Merchandise" },
  { key: "updates", label: "Announcements" },
  { key: "sponsors", label: "Sponsors" },
  { key: "faq", label: "FAQs" },
  { key: "gallery", label: "Gallery" },
  { key: "committee", label: "Committee" },
  { key: "contact", label: "Contact" },
  { key: "invitation", label: "Invitation" },
];

export const SPONSOR_TIERS = ["Major", "Supporting", "Community"];

/** The body's limit in visible characters (markup not counted), as the server counts it. */
export const BODY_MAX = 600;
export const SHARING_MAX = 300;

export const STATE_PILL: Record<ContentState, { label: string; tone: IStatusTone }> = {
  published: { label: "Published", tone: "success" },
  scheduled: { label: "Scheduled", tone: "brand" },
  draft: { label: "Draft", tone: "warning" },
  expired: { label: "Expired", tone: "neutral" },
  archived: { label: "Archived", tone: "neutral" },
  none: { label: "Not published", tone: "neutral" },
};

export const REVISION_PILL: Record<RevisionState, { label: string; tone: IStatusTone }> = {
  live: { label: "Live", tone: "success" },
  scheduled: { label: "Scheduled", tone: "brand" },
  draft: { label: "Draft", tone: "warning" },
  retired: { label: "Retired", tone: "neutral" },
};

/** The editor's fields. Homepage parts are ticked when shown, so the form holds the visible ones. */
export interface IContentForm {
  title: string;
  body: string;
  group?: string;
  pin?: boolean;
  time?: string;
  place?: string;
  url?: string;
  productId?: string;
  email?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  tag?: string;
  cta?: string;
  visible?: string[];
}

export const formFromPayload = (section: ContentSection, p?: IContentPayload): IContentForm => ({
  title: p?.title ?? "",
  body: p?.body ?? "",
  group: p?.group ?? (section === "sponsors" ? undefined : ""),
  pin: p?.pin ?? false,
  time: p?.time ?? "",
  place: p?.place ?? "",
  url: p?.url ?? "",
  productId: p?.productId,
  email: p?.email ?? "",
  phone: p?.phone ?? "",
  line1: p?.line1 ?? "",
  line2: p?.line2 ?? "",
  tag: p?.tag ?? "",
  cta: p?.cta ?? "",
  visible: HOMEPAGE_PARTS.map((h) => h.key).filter((k) => !(p?.hidden ?? []).includes(k)),
});

const trimmed = (v: string | undefined) => (v ?? "").trim();
/** Optional text: left out when blank, so the server applies its own default. */
const optional = (v: string | undefined) => trimmed(v) || undefined;

/** The PATCH/POST payload: only the keys this section accepts. */
export const payloadFromForm = (section: ContentSection, v: IContentForm): IContentPayload => {
  const base: IContentPayload = { title: trimmed(v.title), body: trimmed(v.body) };
  const extra: Partial<IContentPayload> = (() => {
    switch (section) {
      case "homepage":
        return {
          line1: trimmed(v.line1),
          line2: trimmed(v.line2),
          tag: trimmed(v.tag),
          cta: trimmed(v.cta),
          hidden: HOMEPAGE_PARTS.map((h) => h.key).filter((k) => !(v.visible ?? []).includes(k)),
        };
      case "announcements":
        return { group: optional(v.group), pin: !!v.pin };
      case "program":
        return { time: trimmed(v.time), place: optional(v.place) };
      case "sponsors":
        return { group: optional(v.group), url: optional(v.url) };
      case "merchandise":
        return { productId: v.productId };
      case "faqs":
      case "committee":
        return { group: optional(v.group) };
      case "gallery":
        return { group: optional(v.group), url: optional(v.url) };
      case "contact":
        return { email: optional(v.email), phone: optional(v.phone), url: optional(v.url) };
      case "sharing":
        return {};
    }
  })();
  return Object.fromEntries(Object.entries({ ...base, ...extra }).filter(([, x]) => x !== undefined)) as unknown as IContentPayload;
};

/** The server names fields "payload.title"; the form names them "title" (and "visible" for hidden parts). */
export const formFieldErrors = (fields: Record<string, string>) => {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(fields)) {
    if (!key.startsWith("payload.")) continue;
    const name = key.slice("payload.".length);
    out[name === "hidden" ? "visible" : name] = message;
  }
  return out;
};

/** The words a reader sees, as the server counts them against the limit. */
export const visibleLength = (body: string) =>
  body
    .split("\n")
    .map((line) => line.trim().replace(/^(#{1,6}\s+|>\s?|\d+[.)]\s+|[-*•]\s+)/, ""))
    .join(" ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim().length;

export type IFormat = "bold" | "heading" | "bullets" | "steps" | "note" | "link";

/**
 * Wraps the selection (bold, link) or prefixes its lines (heading, lists, note) with the Markdown
 * subset the server keeps. Returns the new text and where the caret goes.
 */
export const applyFormat = (text: string, start: number, end: number, format: IFormat) => {
  const selected = text.slice(start, end);
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const prefixLines = (prefix: (i: number) => string) => {
    const block = text
      .slice(lineStart, end)
      .split("\n")
      .map((line, i) => prefix(i) + line.replace(/^(#{1,6}\s+|>\s?|\d+[.)]\s+|[-*•]\s+)/, ""))
      .join("\n");
    return { text: text.slice(0, lineStart) + block + text.slice(end), caret: lineStart + block.length };
  };
  switch (format) {
    case "bold": {
      const inner = selected || "bold text";
      return { text: `${text.slice(0, start)}**${inner}**${text.slice(end)}`, caret: start + inner.length + 4 };
    }
    case "link": {
      const inner = selected || "link text";
      const insert = `[${inner}](https://)`;
      // The caret lands before ")" so the address can be typed straight away.
      return { text: text.slice(0, start) + insert + text.slice(end), caret: start + insert.length - 1 };
    }
    case "heading":
      return prefixLines(() => "## ");
    case "bullets":
      return prefixLines(() => "- ");
    case "steps":
      return prefixLines((i) => `${i + 1}. `);
    case "note":
      return prefixLines(() => "> ");
  }
};

// ─── Manila time ─────────────────────────────────────────────────────────────
// The pickers show Manila wall time whatever the device's zone: a picked value is read as Manila
// time and sent with Manila's offset, which is +08:00 all year (no daylight saving).

const MANILA_OFFSET = "+08:00";

const wallParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: MANILA,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** A moment as a picker value showing its Manila wall time. */
export const manilaWall = (at: string | Date): Dayjs => {
  const p = Object.fromEntries(wallParts.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return dayjs(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`);
};

/** A picker value (Manila wall time) as the ISO the API wants, offset included. */
export const manilaIso = (wall: Dayjs) => `${wall.format("YYYY-MM-DDTHH:mm")}:00${MANILA_OFFSET}`;

/** "15:00" → "3:00 PM". */
export const formatProgramTime = (time?: string) => {
  const m = /^(\d{2}):(\d{2})$/.exec(time ?? "");
  if (!m) return time ?? "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
};
