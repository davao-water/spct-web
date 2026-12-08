import { useEffect, useId, useMemo, useRef, useState, type RefObject } from "react";
import dayjs from "dayjs";
import { useSite } from "../data/public/public.hook";
import type { INewsTag, IPublicSiteResponse } from "../../models/data/public/site.response";
import { formatShortDate, hasClockTime } from "../../utils/format.utils";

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
  key: "registered" | "batches" | "guests";
  value: number;
  label: string;
  sub: string;
}

export interface IPodiumPlace {
  rank: 1 | 2 | 3;
  batch: number;
  alumni: number;
}

export interface IHomeNews {
  id: number;
  tag: INewsTag;
  title: string;
  dateLabel: string;
  excerpt: string;
  imageUrl?: string;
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
  program: IPublicSiteResponse["program"];
  nightOverline: string;
  news: IHomeNews[];
  sponsors: IPublicSiteResponse["sponsors"];
  closesLabel: string;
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
const mottoTitle = (motto: string): IHomeView["title"] => {
  const comma = motto.indexOf(",");
  if (comma < 0) {
    const quoted = `“${motto}”`;
    return { wide: scriptLines([quoted]), phone: scriptLines(balanceLines(quoted, 2)) };
  }
  const first = `“${motto.slice(0, comma + 1)}`;
  const second = `${motto.slice(comma + 1).trim()}”`;
  return {
    wide: scriptLines([first, second]),
    phone: scriptLines([...balanceLines(first, 2), second]),
  };
};

const PODIUM_ORDER = [2, 1, 3] as const;

const shortYear = (batch?: number) => (batch ? `’${String(batch).slice(-2)}` : "");

export const buildHomeView = (site: IPublicSiteResponse): IHomeView => {
  const starts = dayjs(site.startsAt);
  const clock = hasClockTime(site.startsAt) ? " · h:mm A" : "";
  const ranked = site.topBatches.slice(0, 3);
  const podium = PODIUM_ORDER.flatMap((rank) => {
    const place = ranked[rank - 1];
    return place ? [{ rank, batch: place.batch, alumni: place.alumni }] : [];
  });

  return {
    startsAt: site.startsAt,
    overline: site.title.toUpperCase(),
    host: site.host && {
      logoUrl: site.host.logoUrl,
      alt: `${site.host.name}, Batch ${site.host.batch} — this year's host batch`,
    },
    motto: site.motto,
    title: mottoTitle(site.motto),
    pillars: site.pillars,
    whenShort: starts.format(`ddd, D MMM YYYY${clock}`),
    whenLong: starts.format(`dddd, D MMMM YYYY${clock}`),
    place: site.venueArea,
    stats: [
      { key: "registered", value: site.stats.registered, label: "Registered alumni", sub: "and counting" },
      { key: "batches", value: site.stats.batches, label: "Batches represented", sub: "with registered alumni" },
      { key: "guests", value: site.stats.guests, label: "Registered guests", sub: "family and friends" },
    ],
    podium,
    flagLabels: [shortYear(ranked[1]?.batch), shortYear(ranked[0]?.batch), shortYear(ranked[2]?.batch)],
    program: site.program,
    nightOverline: `ON ${starts.format("D MMMM")}`.toUpperCase(),
    news: site.news.slice(0, 3).map((item) => ({
      id: item.id,
      tag: item.tag,
      title: item.title,
      dateLabel: formatShortDate(item.date),
      excerpt: item.excerpt,
      imageUrl: item.imageUrl,
    })),
    sponsors: site.sponsors.slice(0, 6),
    closesLabel: `REGISTRATION CLOSES ${formatShortDate(site.registrationClosesAt).toUpperCase()}`,
  };
};

/** The home page: the site payload shaped for its sections. */
export const useHomePage = () => {
  const { data: site, isLoading } = useSite();
  const view = useMemo(() => (site ? buildHomeView(site) : undefined), [site]);
  return { view, isLoading };
};
