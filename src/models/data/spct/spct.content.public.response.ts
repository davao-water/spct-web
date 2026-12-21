/** The website sections staff publish in Website content, in the API's order. */
export type ContentSection =
  | "homepage"
  | "announcements"
  | "program"
  | "sponsors"
  | "merchandise"
  | "faqs"
  | "gallery"
  | "committee"
  | "contact"
  | "sharing";

/** Homepage parts staff may hide. */
export type HomepagePart =
  | "time"
  | "batches"
  | "program"
  | "merch-feature"
  | "updates"
  | "sponsors"
  | "faq"
  | "gallery"
  | "committee"
  | "contact"
  | "invitation";

/** What every published entry carries: no staff, no revision numbers. */
export interface IContentEntry {
  id: string;
  section: ContentSection;
  /** The staff's order within the section, from 1. */
  position: number;
  title: string;
  /** The Markdown subset markdown.utils reads (sanitized on the server); may be empty. */
  body: string;
  /** The body as plain text, cut to about 180 characters for cards. */
  summary: string;
  publishedAt: string;
  endAt?: string;
}

export interface IHomepageEntry extends IContentEntry {
  line1: string;
  line2: string;
  tag: string;
  cta: string;
  hidden: HomepagePart[];
}

export interface IAnnouncementEntry extends IContentEntry {
  /** The category; "General" when staff gave none. */
  group: string;
  pin: boolean;
}

export interface IProgramContentEntry extends IContentEntry {
  /** 24-hour event-day time, "15:00". */
  time: string;
  place: string;
}

export interface ISponsorEntry extends IContentEntry {
  group: "Major" | "Supporting" | "Community";
  url?: string;
}

export interface IMerchFeatureEntry extends IContentEntry {
  productId: string;
  product: { id: string; name: string; code: string; category: string; price: number; description?: string };
}

export interface IFaqEntry extends IContentEntry {
  /** The topic. */
  group: string;
}

export interface IGalleryEntry extends IContentEntry {
  group: string;
  url: string;
}

export interface ICommitteeEntry extends IContentEntry {
  /** The committee or position. */
  group: string;
}

export interface IContactEntry extends IContentEntry {
  email?: string;
  phone?: string;
  url?: string;
}

/** GET /public/content: what the public site shows now, grouped by section; every section is present. */
export interface IPublicContentResponse {
  sections: {
    homepage: IHomepageEntry[];
    announcements: IAnnouncementEntry[];
    program: IProgramContentEntry[];
    sponsors: ISponsorEntry[];
    merchandise: IMerchFeatureEntry[];
    faqs: IFaqEntry[];
    gallery: IGalleryEntry[];
    committee: ICommitteeEntry[];
    contact: IContactEntry[];
    sharing: IContentEntry[];
  };
}
