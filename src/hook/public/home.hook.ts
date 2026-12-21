import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import dayjs from "dayjs";
import hostLogo2002 from "../../assets/logo/dosmildos-2002.png";
import type { IPublicContentResponse } from "../../models/data/spct/spct.content.public.response";
import type { IBatchTotal, IEventHomeResponse } from "../../models/data/spct/spct.public.response";
import { formatCentavos } from "../../utils/format.utils";
import { eventDay, homepageEntry, isHomepagePartHidden, splitTag, toProgramSummary } from "../../utils/spct.content.utils";
import { formatPhtClock } from "../../utils/spct.merch.utils";
import { usePublicContent } from "../data/spct/spct.content.public.hook";
import { useBatchTotals, useEventHome } from "../data/spct/spct.hook";
import { useLatestAnnouncements } from "./announcements.hook";

/** The public layout's scroll container (the body itself never scrolls). */
const SCROLLER_ID = "public-scroller";
const COUNT_UP_MS = 1300;

/** Joins the truthy class names. */
export const classNames = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ");

/** A page-unique id for an SVG pattern or path. */
export const useSvgId = (name: string) => `${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const canObserve = () => typeof window !== "undefined" && "IntersectionObserver" in window;

/**
 * True once the element has scrolled into view (and stays true). Starts true
 * when motion is reduced or the browser can't observe, so nothing stays hidden.
 */
export const useInView = <T extends Element>(): [RefObject<T | null>, boolean] => {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(() => prefersReducedMotion() || !canObserve());

  useEffect(() => {
    const element = ref.current;
    if (inView || !element) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setInView(true);
        observer.disconnect();
      },
      { root: document.getElementById(SCROLLER_ID), threshold: 0.15, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [inView]);

  return [ref, inView];
};

/** Counts from 0 up to `target` (ease-out) once the element is in view. */
export const useCountUp = (target: number) => {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / COUNT_UP_MS);
      setValue(Math.round(target * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [inView, target]);

  return { ref, value };
};

export interface ICountdownTile {
  label: string;
  value: string;
}

const DAY = 86_400_000;
const HOUR = 3_600_000;
const MINUTE = 60_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** Days, hours, minutes and seconds until `startsAt`, ticking each second. */
export const useCountdown = (startsAt?: string): ICountdownTile[] => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  return useMemo(() => {
    const target = startsAt ? dayjs(startsAt).valueOf() : Number.NaN;
    let ms = Number.isNaN(target) ? 0 : Math.max(0, target - now);
    const days = Math.floor(ms / DAY);
    ms -= days * DAY;
    const hours = Math.floor(ms / HOUR);
    ms -= hours * HOUR;
    const minutes = Math.floor(ms / MINUTE);
    ms -= minutes * MINUTE;
    const seconds = Math.floor(ms / 1000);
    return [
      { label: "DAYS", value: String(days) },
      { label: "HOURS", value: pad(hours) },
      { label: "MINUTES", value: pad(minutes) },
      { label: "SECONDS", value: pad(seconds) },
    ];
  }, [startsAt, now]);
};

export interface IHomeStat {
  key: "registered" | "batches" | "third";
  value: number;
  label: string;
  sub: string;
}

export interface IPodiumPlace {
  rank: 1 | 2 | 3;
  batch: number;
  alumni: number;
}

/** What the home page shows, derived from the site payload. */
export interface IHomeView {
  startsAt: string;
  overline: string;
  /** The host batch's logo, when the event has one. */
  host?: { logoUrl: string; alt: string };
  /** The motto, unquoted, for screen readers. */
  motto: string;
  /** The motto as the handwritten title: two lines on wide screens, three on phones. */
  title: { wide: IScriptLines; phone: IScriptLines };
  /** "Balik.", "Magkita.", "Magsadya." — shown with an icon each under the title. */
  pillars: string[];
  whenShort: string;
  whenLong: string;
  place: string;
  stats: IHomeStat[];
  /** Ranks 2-1-3, the podium's left-to-right order. */
  podium: IPodiumPlace[];
  /** "’98", "’02", "’05" — the flag illustration's labels, left to right. */
  flagLabels: [string, string, string];
  program: { time: string; title: string; place: string }[];
  nightOverline: string;
  sponsors: { id: string; name: string; logoUrl?: string }[];
  /** Merchandise staff feature on the home page; each links to the merchandise page. */
  merch: IHomeMerchView[];
  /** The hero's call to action, as the homepage entry words it. */
  cta: string;
  /** Over the closing invitation: "ADMISSION IS FREE". */
  closesLabel: string;
  /** Which sections show: staff hide homepage parts in Website content; empty ones stay out. */
  show: Record<"countdown" | "podium" | "program" | "merch" | "news" | "sponsors" | "invitation", boolean>;
}

export interface IHomeMerchView {
  id: string;
  title: string;
  summary: string;
  /** "Complete bundle · ₱5,000.00". */
  product: string;
}

/** Lines of handwritten text and the width to draw them at. */
export interface IScriptLines {
  lines: string[];
  /** The SVG drawing width: about 105 units a letter at the 230-unit font, so nothing is squeezed. */
  width: number;
}

const scriptLines = (lines: string[]): IScriptLines => ({
  lines,
  width: Math.max(1100, Math.max(...lines.map((line) => line.length)) * 105 + 100),
});

/** Breaks text at spaces into `count` lines of about equal length. */
const balanceLines = (text: string, count: number): string[] => {
  const target = text.length / count;
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > target && lines.length < count - 1) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
};

/**
 * The quoted motto as the hero's script title. Wide screens break it after
 * its first comma, as the poster does; phones split that first half again so
 * the letters stay large.
 */
const lineTitle = (first: string, second: string): IHomeView["title"] => ({
  wide: scriptLines([first, second]),
  phone: scriptLines([...balanceLines(first, 2), second]),
});

const mottoTitle = (motto: string): IHomeView["title"] => {
  const comma = motto.indexOf(",");
  if (comma < 0) {
    const quoted = `“${motto}”`;
    return { wide: scriptLines([quoted]), phone: scriptLines(balanceLines(quoted, 2)) };
  }
  return lineTitle(`“${motto.slice(0, comma + 1)}`, `${motto.slice(comma + 1).trim()}”`);
};

const PODIUM_ORDER = [2, 1, 3] as const;

const shortYear = (batch?: number) => (batch ? `’${String(batch).slice(-2)}` : "");

/** The API has no host-logo field yet; the logos we have are bundled, by host batch. */
const HOST_LOGOS: Record<number, string> = { 2002: hostLogo2002 };

/** How many sponsors the home page's strip shows. */
const HOME_SPONSORS = 6;

export interface IHomeSources {
  event: IEventHomeResponse;
  /** Every graduation year's counts; empty while they load or if they fail. */
  batches?: IBatchTotal[];
  /** The published website content; the event's own slogan stands in without it. */
  content?: IPublicContentResponse;
}

/**
 * The home page from the event (when, where, slogan), the batch totals (counts, podium) and the
 * published website content (hero words, program, merchandise, sponsors, hidden sections).
 */
export const buildHomeView = ({ event, batches = [], content }: IHomeSources): IHomeView => {
  const day = dayjs(eventDay(event));
  const clock = event.timeConfirmed ? ` · ${formatPhtClock(event.startsAt)}` : "";
  const ranked = batches.filter((b) => b.registered > 0).sort((a, b) => b.registered - a.registered || b.batch - a.batch);
  const podium = PODIUM_ORDER.flatMap((rank) => {
    const place = ranked[rank - 1];
    return place ? [{ rank, batch: place.batch, alumni: place.registered }] : [];
  });
  const registered = ranked.reduce((sum, b) => sum + b.registered, 0);
  const present = batches.reduce((sum, b) => sum + b.present, 0);
  const invited = event.batches.max - event.batches.min + 1;

  const home = content && homepageEntry(content);
  const motto = home ? `${home.line1} ${home.line2}` : (event.slogan ?? event.title);
  const logo = HOST_LOGOS[event.host.batch];
  const program = content ? toProgramSummary(content) : [];
  const sponsors = (content?.sections.sponsors ?? []).slice(0, HOME_SPONSORS).map((s) => ({ id: s.id, name: s.title }));
  const merch = (content?.sections.merchandise ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    summary: m.summary,
    product: `${m.product.name} · ${formatCentavos(m.product.price)}`,
  }));
  const hidden = (part: Parameters<typeof isHomepagePartHidden>[1]) => isHomepagePartHidden(content, part);

  return {
    startsAt: event.startsAt,
    overline: event.title.toUpperCase(),
    host: logo ? { logoUrl: logo, alt: `${event.host.label}, Batch ${event.host.batch} — this year's host batch` } : undefined,
    motto,
    title: home ? lineTitle(`“${home.line1}`, `${home.line2}”`) : mottoTitle(motto),
    pillars: home ? splitTag(home.tag) : [],
    whenShort: `${day.format("ddd, D MMM YYYY")}${clock}`,
    whenLong: `${day.format("dddd, D MMMM YYYY")}${clock}`,
    place: event.venue,
    stats: [
      { key: "registered", value: registered, label: "Registered alumni", sub: "and counting" },
      { key: "batches", value: ranked.length, label: "Batches represented", sub: "with registered alumni" },
      // v2 has no guests: before the night, how many classes are invited; on it, who has arrived.
      present > 0
        ? { key: "third", value: present, label: "Checked in", sub: "at the gate tonight" }
        : { key: "third", value: invited, label: "Batches invited", sub: `classes of ${event.batches.min} to ${event.batches.max}` },
    ],
    podium,
    flagLabels: [shortYear(ranked[1]?.batch), shortYear(ranked[0]?.batch), shortYear(ranked[2]?.batch)],
    program,
    nightOverline: `ON ${day.format("D MMMM")}`.toUpperCase(),
    sponsors,
    merch,
    cta: (home?.cta || "Register now").toUpperCase(),
    closesLabel: event.open.registration ? "REGISTRATION IS OPEN · ADMISSION IS FREE" : "ADMISSION IS FREE",
    show: {
      countdown: !hidden("time"),
      podium: !hidden("batches") && podium.length > 0,
      program: !hidden("program") && program.length > 0,
      merch: !hidden("merch-feature") && merch.length > 0,
      news: !hidden("updates"),
      sponsors: !hidden("sponsors") && sponsors.length > 0,
      invitation: !hidden("invitation"),
    },
  };
};

/** The home page: the event, the batch totals and the website content, shaped for its sections. */
export const useHomePage = () => {
  const event = useEventHome();
  const batches = useBatchTotals();
  const content = usePublicContent();
  const view = useMemo(
    () => (event.data ? buildHomeView({ event: event.data, batches: batches.data, content: content.data }) : undefined),
    [event.data, batches.data, content.data],
  );
  const news = useLatestAnnouncements(3);
  // Wait for the content too, so the hero doesn't swap from the slogan to the homepage's words.
  return { view, news, isLoading: event.isLoading || content.isLoading };
};
