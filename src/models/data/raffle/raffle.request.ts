import type { IPrizeTier, IRaffleRules } from "./raffle.response";

/** Leave `id` out to create; new prizes are drawn last. */
export interface IPrizeSaveRequest {
  eventId: string;
  id?: string;
  name: string;
  tier: IPrizeTier;
  sponsor?: string;
  quantity: number;
  imagePath?: string;
}

/** Moves a prize one place earlier or later in the draw. */
export interface IPrizeMoveRequest {
  id: string;
  direction: "up" | "down";
}

export interface IRaffleDrawRequest {
  eventId: string;
  prizeId: string;
}

/** Sets an awaiting draw aside (the winner isn't there) and draws again for the same prize. */
export interface IRaffleRedrawRequest {
  drawId: string;
  reason: string;
}

export interface IRaffleRulesRequest extends IRaffleRules {
  eventId: string;
}
