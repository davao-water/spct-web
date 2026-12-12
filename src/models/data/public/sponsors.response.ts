export interface ISponsorResponse {
  id: string;
  name: string;
  description?: string;
  logoUrl?: string;
  websiteUrl?: string;
  facebookUrl?: string;
}

/** A tier and its visible sponsors, top tier first; empty tiers are left out. */
export interface ISponsorTierResponse {
  name: string;
  sponsors: ISponsorResponse[];
}
