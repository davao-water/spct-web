import type { IStatusTone } from "../components/common/status/StatusPill";
import type { AwardStatus, IAward, IDraw, IDrawRules, IPrize, PrizeStatus } from "../models/data/spct/spct.eventday.response";
import { SOURCE_LABEL } from "./spct.format.utils";
import { isSpctError, spctErrorMessage } from "./spct.error.utils";

export const PRIZE_CATEGORIES = ["Door prize", "Major prize", "Grand prize"] as const;

/** At most five winners a round (the API refuses more). */
export const MAX_WINNERS = 5;

/** "Checked in · One win · All batches · All sources" — the rules a draw runs (or ran) under. */
export const ruleText = (r: IDrawRules) =>
  [
    r.requireCheckin ? "Checked in" : "Active registrations",
    r.repeatWinners ? "Repeat wins allowed" : "One win",
    r.batch ? `Batch ${r.batch}` : "All batches",
    r.source ? SOURCE_LABEL[r.source] : "All sources",
  ].join(" · ");

/** v29's "Who can win?" paragraph, from the rules the server will apply. */
export const whoCanWin = (r: IDrawRules) =>
  [
    r.requireCheckin ? "Check-in required." : "All active registrations qualify.",
    "One entry per person per draw.",
    r.repeatWinners ? "Repeat winners allowed." : "Previous selections stay excluded.",
    "Resolve possible duplicate registrations before drawing.",
  ].join(" ");

export const AWARD_PILL: Record<AwardStatus, { label: string; tone: IStatusTone }> = {
  unclaimed: { label: "Unclaimed", tone: "warning" },
  claimed: { label: "Claimed", tone: "solidSuccess" },
  redrawn: { label: "Redrawn", tone: "neutral" },
};

export const PRIZE_PILL: Record<PrizeStatus, { label: string; tone: IStatusTone }> = {
  available: { label: "Available", tone: "success" },
  paused: { label: "Paused", tone: "warning" },
  exhausted: { label: "Exhausted", tone: "neutral" },
};

export const roundCode = (round: number) => `RF-${String(round).padStart(3, "0")}`;

export const winnersLabel = (n: number) => `${n} winner${n === 1 ? "" : "s"}`;

/**
 * Why a draw can't run, checked in the browser before asking (the server checks again).
 * Empty when it can.
 */
export const drawProblem = (o: { open: boolean; prize?: IPrize; count: number; eligible: number }) => {
  if (!o.open) return "Draws are closed in event settings.";
  if (!o.prize || o.prize.status === "paused") return "Select an available prize.";
  if (o.prize.remaining < 1) return "Every unit of this prize is already awarded.";
  if (o.eligible < 1) return "Nobody is eligible for this draw. Review attendance and eligibility.";
  if (o.count > o.prize.remaining) return "Choose up to five winners within the remaining prize quantity.";
  if (o.count > o.eligible) return "Too few eligible Petreans. Review attendance and eligibility.";
  return "";
};

/** Every award in the loaded draws, by id: an award's replacement or predecessor sits in another round. */
export const awardsById = (draws: IDraw[] | undefined) => {
  const map = new Map<string, IAward>();
  for (const d of draws ?? []) for (const w of d.winners) map.set(w.id, w);
  return map;
};

/** A lost answer or a server failure: the write may or may not have happened. */
export const outcomeUnknown = (error: unknown) => !isSpctError(error) || error.status === 0 || error.status >= 500;

/** Someone else acted on the record first (412). */
export const isStaleError = (error: unknown) => isSpctError(error) && error.status === 412;

export const staleMessage = (thing: string) => `Someone else updated this ${thing} first. It has been reloaded — check it and try again.`;

/** A write's refusal, worded for the desk. The API's messages already name the problem. */
export const deskErrorMessage = (error: unknown, fallback: string, thing: string) => {
  if (!isSpctError(error)) return fallback;
  if (error.status === 412) return staleMessage(thing);
  // The app forgot the version: a bug, not something the operator did.
  if (error.status === 428) return "The app didn't send this record's version. Reload the page and try again.";
  if (error.status === 0 || error.status >= 500) return fallback;
  if (error.status === 422) {
    const first = error.fields && Object.values(error.fields)[0];
    if (first) return first;
  }
  return spctErrorMessage(error, fallback);
};

/** A draw whose answer never arrived: sending it again returns the same stored winners. */
export const DRAW_UNKNOWN =
  "The answer didn't arrive, so the draw may already have run. Confirm again: the same request returns the same winners and never draws twice.";
