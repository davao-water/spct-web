import type { IStatusTone } from "../../components/common/status/StatusPill";
import type { IDrawStatus, IPrizeTier } from "../../models/data/raffle/raffle.response";

export const PRIZE_TIERS: { value: IPrizeTier; label: string }[] = [
  { value: "minor", label: "Minor" },
  { value: "major", label: "Major" },
  { value: "grand", label: "Grand" },
];

export const tierLabel = (tier: IPrizeTier) => PRIZE_TIERS.find((t) => t.value === tier)?.label ?? tier;

export const DRAW_STATUS: Record<IDrawStatus, { label: string; tone: IStatusTone }> = {
  awaiting: { label: "Awaiting", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  redrawn: { label: "Redrawn", tone: "error" },
};

/** "…000482": the end of a registration number is enough to read out on stage. */
export const shortReference = (referenceNo: string) => `…${referenceNo.slice(-6)}`;
