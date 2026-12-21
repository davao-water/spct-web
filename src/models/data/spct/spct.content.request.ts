/** The website's sections, in the order the staff screen lists them (content.ts SECTIONS). */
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

/** An entry's state on the website now, as the list reports it. */
export type ContentState = "published" | "scheduled" | "draft" | "archived" | "expired" | "none";

export interface IContentListRequest {
  section?: ContentSection;
  status?: Exclude<ContentState, "none">;
  q?: string;
  page?: number;
  pageSize?: 10 | 20 | 50 | 100;
}

/**
 * One section's fields. The server keeps only the keys its section allows (title and body always;
 * homepage: line1, line2, tag, cta, hidden; announcements: group, pin; program: time, place;
 * sponsors: group, url; merchandise: productId; faqs/committee: group; gallery: group, url;
 * contact: email, phone, url).
 */
export interface IContentPayload {
  title: string;
  body?: string;
  group?: string;
  pin?: boolean;
  time?: string;
  place?: string;
  url?: string;
  productId?: string;
  email?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  tag?: string;
  cta?: string;
  hidden?: string[];
}

/** POST /content and PATCH /content/{id}. `position` is 1-based in the section. */
export interface IContentWriteRequest {
  section: ContentSection;
  payload: IContentPayload;
  position: number;
}

/** POST /content/{id}/publish. Times carry their offset; a publishAt at or before now goes live at once. */
export interface IContentPublishRequest {
  revision: number;
  publishAt: string;
  endAt?: string;
}

export interface IContentArchiveRequest {
  reason: string;
}
