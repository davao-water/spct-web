import type { DisplayScene, IDisplayState } from "../models/data/spct/spct.eventday.response";
import { formatPhtClock } from "./spct.merch.utils";

/** The slide names as the operator sees them (v29's wording). */
export const SCENE_LABEL: Record<DisplayScene, string> = {
  attendance: "Attendance",
  batches: "Top batches",
  program: "Program",
  announcement: "Announcement",
  raffle: "Raffle",
  sponsors: "Sponsors",
};

/** The seconds a slide may stay up, as the API accepts them. */
export const SLIDE_SECONDS = [5, 10, 15, 20, 30, 60] as const;

/** The display's rotation, as stored: no writes happen while it rotates. */
export type IRotation = Pick<IDisplayState, "scene" | "cycle" | "hold" | "seconds" | "changedAt">;

export interface ICurrentSlide {
  scene: DisplayScene;
  index: number;
  /** When the next slide comes up (ms since the epoch, on the same clock as `now`); null when not rotating. */
  nextAt: number | null;
}

/**
 * The slide on screen at `now`. While cycling (and not held) the slide is
 * `scenes[(indexOf(scene) + floor((now − changedAt) / seconds)) mod scenes.length]`,
 * so every screen and the operator's preview agree without the server writing anything.
 * `now` must be on the server's clock: correct the local clock with `clockOffset` first.
 */
export const currentSlide = (state: IRotation, scenes: readonly DisplayScene[], now: number): ICurrentSlide => {
  const start = Math.max(0, scenes.indexOf(state.scene));
  const fallback = scenes[start] ?? state.scene;
  const changedAt = Date.parse(state.changedAt);
  const step = state.seconds * 1000;
  if (!state.cycle || state.hold || !scenes.length || !Number.isFinite(changedAt) || !(step > 0)) {
    return { scene: fallback, index: start, nextAt: null };
  }
  // A clock slightly behind the server's must not count backwards.
  const ticks = Math.floor(Math.max(0, now - changedAt) / step);
  const index = (start + ticks) % scenes.length;
  return { scene: scenes[index], index, nextAt: changedAt + (ticks + 1) * step };
};

/** The scene `delta` steps from `index`, wrapping both ways (Previous / Next). */
export const stepScene = (scenes: readonly DisplayScene[], index: number, delta: number): DisplayScene => {
  const n = scenes.length;
  return scenes[(((index + delta) % n) + n) % n];
};

/** How far the server's clock is ahead of this device's: add it to Date.now(). */
export const clockOffset = (serverTime: string | undefined, receivedAt: number) => {
  const server = serverTime ? Date.parse(serverTime) : NaN;
  return Number.isFinite(server) && receivedAt > 0 ? server - receivedAt : 0;
};

/** "Next in 12s" / "Manual" / "On hold" under the preview. */
export const rotationLabel = (state: Pick<IRotation, "cycle" | "hold">, slide: ICurrentSlide, now: number) => {
  if (state.hold) return "On hold";
  if (!state.cycle || slide.nextAt === null) return "Manual";
  return `Next in ${Math.max(0, Math.ceil((slide.nextAt - now) / 1000))}s`;
};

/**
 * What a person types, shaped as a pairing code: upper case, letters and digits only,
 * a hyphen after the fourth ("abcd1234" → "ABCD-1234"). Eight characters at most.
 */
export const formatPairingCode = (input: string) => {
  const raw = input.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8);
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw;
};

export const isCompletePairingCode = (code: string) => /^[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(code);

/** The venue screen hasn't had a good refresh for three refresh periods. */
export const isFeedStale = (lastOkAt: number, refreshSeconds: number, now: number) =>
  lastOkAt > 0 && now - lastOkAt > 3 * refreshSeconds * 1000;

/** "8 s ago", "3 min ago", "2 h ago" — for a screen's last refresh. */
export const relativeAgo = (iso: string | null, now: number) => {
  if (!iso) return "never";
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 60) return `${seconds} s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
};

/** "9:41" — what's left on a pairing code, from milliseconds. */
export const countdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

/** "10:42 AM" in Manila. */
export const phtClock = (ms: number) => formatPhtClock(new Date(ms).toISOString());
