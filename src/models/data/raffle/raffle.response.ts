import type { IStoredImage } from "../cms/cms.response";

export type IPrizeTier = "minor" | "major" | "grand";

export interface IRafflePrizeResponse {
  id: string;
  /** Draw order, from 1. */
  order: number;
  name: string;
  tier: IPrizeTier;
  sponsor?: string;
  quantity: number;
  /** Winners drawn and not redrawn (awaiting or confirmed). */
  drawn: number;
  confirmed: number;
  image?: IStoredImage;
}

export type IDrawStatus = "awaiting" | "confirmed" | "redrawn";

export interface IRaffleDrawResponse {
  id: string;
  drawNo: number;
  prizeId: string;
  prizeName: string;
  winnerName: string;
  /** Set when a guest won: the alumnus who brought them. */
  guestOf?: string;
  batch: number;
  referenceNo: string;
  drawnAt: string;
  poolSize: number;
  operator?: string;
  status: IDrawStatus;
  redrawReason?: string;
  replacesDrawNo?: number;
}

/**
 * The rules staff may change. Being checked in, and one prize per person,
 * always apply: the draw refuses anyone else.
 */
export interface IRaffleRules {
  requirePaymentVerified: boolean;
  guestsEligible: boolean;
}

export interface IRaffleSessionResponse {
  name: string;
  startsAt?: string;
  status: "not_started" | "live" | "paused" | "ended";
  operator?: string;
  display: "connected" | "disconnected" | "idle_screen";
  rules: IRaffleRules;
  /** People who can win the next draw. */
  pool: number;
  prizes: IRafflePrizeResponse[];
  /** Newest first. */
  draws: IRaffleDrawResponse[];
}
