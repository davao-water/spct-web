import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";

/** A way to register, with what it costs. */
export interface IRegistrationTypeResponse {
  id: "solo" | "guest" | "family" | "comp";
  name: string;
  sub: string;
  /** The alumnus's own fee. */
  fee: number;
  maxGuests: number;
  guestFee: number;
  available: boolean;
}

/** Where to send a payment, per method. */
export interface IPayToResponse {
  method: PaymentMethodEnum;
  name: string;
  hint: string;
  accountName: string;
  /** As shown; may be masked. */
  accountNo: string;
  /** What Copy puts on the clipboard. */
  copyValue: string;
  /** Merchant QR or map image; a labelled tile shows until one is set. */
  imageUrl?: string;
  imageLabel: string;
}

export interface IProgramItemResponse {
  time: string;
  title: string;
  place: string;
}

export type INewsTag = "IMPORTANT" | "REGISTRATION" | "PROGRAM" | "NEWS";

export interface INewsResponse {
  id: string;
  tag: INewsTag;
  title: string;
  date: string;
  excerpt: string;
  imageUrl?: string;
}

/**
 * Everything the public site shows about the event, in one call: when and
 * where, fees, payment details, live counts, program, news and sponsors.
 */
export interface IPublicSiteResponse {
  eventId: string;
  title: string;
  theme: string;
  motto: string;
  /** The batch hosting this year's homecoming, shown with its logo in the hero. */
  host?: { name: string; batch: number; logoUrl: string };
  /** The poster's call under the motto: "Balik.", "Magkita.", "Magsadya.". */
  pillars: string[];
  /** ISO time, or a bare date ("2027-05-16") while the time isn't announced. */
  startsAt: string;
  venue: string;
  venueArea: string;
  address: string;
  registrationClosesAt: string;
  contactEmail: string;
  types: IRegistrationTypeResponse[];
  payTo: IPayToResponse[];
  stats: { registered: number; batches: number; guests: number };
  topBatches: { batch: number; alumni: number }[];
  program: IProgramItemResponse[];
  news: INewsResponse[];
  sponsors: { id: string; name: string; logoUrl?: string }[];
  /** Graduation batches registrants can pick, newest first. */
  batches: number[];
}
