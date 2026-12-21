import { useMemo } from "react";
import type { ISponsorResponse, ISponsorTierResponse } from "../../models/data/public/sponsors.response";
import { useSponsors } from "../data/public/pages.hook";

/** The top tier gets full cards, the next logo cards, the rest name chips. */
export type ITierLayout = "featured" | "cards" | "names";
export type ITierTone = "gold" | "silver" | "bronze" | "maroon";

export interface ISponsorView extends ISponsorResponse {
  /** Shown in the logo box until a logo is uploaded. */
  initials: string;
}

export interface ITierView {
  name: string;
  layout: ITierLayout;
  tone: ITierTone;
  countLabel: string;
  sponsors: ISponsorView[];
}

/** v1's metal names and the tiers staff choose from in Website content. */
const TONES: Record<string, ITierTone> = {
  gold: "gold",
  silver: "silver",
  bronze: "bronze",
  major: "gold",
  supporting: "silver",
  community: "bronze",
};

/** "Petrean Builders" → "PB", "Batch 2002 Alumni" → "B2". */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

export const buildTierViews = (tiers: ISponsorTierResponse[]): ITierView[] =>
  tiers.map((tier, i) => ({
    name: tier.name,
    layout: i === 0 ? "featured" : i === 1 ? "cards" : "names",
    tone: TONES[tier.name.trim().toLowerCase()] ?? "maroon",
    countLabel: `${tier.sponsors.length} ${tier.sponsors.length === 1 ? "sponsor" : "sponsors"}`,
    sponsors: tier.sponsors.map((sponsor) => ({ ...sponsor, initials: initialsOf(sponsor.name) })),
  }));

/** The Sponsors page: each tier, top first. */
export const useSponsorsPage = () => {
  const { data, isLoading, error } = useSponsors();
  const tiers = useMemo(() => (data ? buildTierViews(data) : undefined), [data]);
  return { tiers, isLoading, failed: !!error };
};
