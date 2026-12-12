// What the staff CMS screens read: Homepage, Announcements, Program,
// Sponsors, FAQs and Gallery, for one event.

/** An image as stored ("bucket/file", or a URL) and as shown. */
export interface IStoredImage {
  /** Sent back unchanged when saving. */
  path: string;
  url: string;
}

// ─── Announcements ───────────────────────────────────────────────────────────

/** Scheduled = published with a publish time still to come. */
export type IAnnouncementStatus = "draft" | "scheduled" | "published" | "archived";

export interface IAnnouncementCategory {
  id: string;
  name: string;
  slug: string;
}

export interface IAdminAnnouncementResponse {
  id: string;
  slug: string;
  title: string;
  summary: string;
  /** Markdown, as markdown.utils reads it. */
  body: string;
  categoryId?: string;
  status: IAnnouncementStatus;
  /** ISO time; empty for a draft never published. */
  publishAt?: string;
  authorName?: string;
  cover?: IStoredImage;
  updatedAt: string;
}

export interface IAdminAnnouncementListResponse {
  categories: IAnnouncementCategory[];
  items: IAdminAnnouncementResponse[];
}

// ─── Program ─────────────────────────────────────────────────────────────────

export type IProgramItemStatus = "upcoming" | "happening_now" | "completed" | "cancelled";

export interface IAdminProgramItemResponse {
  id: string;
  /** "17:00". */
  startTime: string;
  endTime?: string;
  title: string;
  location?: string;
  speaker?: string;
  description?: string;
  status: IProgramItemStatus;
}

// ─── Sponsors ────────────────────────────────────────────────────────────────

export interface IAdminSponsorResponse {
  id: string;
  tierId: string;
  name: string;
  description?: string;
  logo?: IStoredImage;
  websiteUrl?: string;
  facebookUrl?: string;
  isVisible: boolean;
}

export interface IAdminSponsorTierResponse {
  id: string;
  name: string;
  sponsors: IAdminSponsorResponse[];
}

// ─── FAQs ────────────────────────────────────────────────────────────────────

export interface IAdminFaqResponse {
  id: string;
  topicId: string;
  question: string;
  answer: string;
  isPublished: boolean;
}

export interface IAdminFaqTopicResponse {
  id: string;
  name: string;
  items: IAdminFaqResponse[];
}

// ─── Homepage ────────────────────────────────────────────────────────────────

export type IHighlightIcon = "people" | "plate" | "microphone" | "medal" | "gift" | "pennant" | "music" | "camera" | "star";

export type IHomepageSectionKey =
  | "countdown_stats"
  | "top_batches"
  | "program"
  | "highlights"
  | "latest_news"
  | "sponsors"
  | "closing_banner";

/** Which version of the homepage shows: before, on, or after the day. */
export type IHomepageState = "pre_event" | "event_day" | "post_event";

export interface IHomepageHighlight {
  label: string;
  icon: IHighlightIcon;
}

export interface IHomepageSection {
  key: IHomepageSectionKey;
  label: string;
  sourceNote: string;
  isVisible: boolean;
}

export interface IHomepageResponse {
  themeTitle: string;
  lineAboveTitle: string;
  slogan: string;
  highlightsIntro: string;
  highlights: IHomepageHighlight[];
  sections: IHomepageSection[];
  state: IHomepageState;
  publishedAt?: string;
  publishedByName?: string;
}

// ─── Gallery ─────────────────────────────────────────────────────────────────

export interface IGalleryPhotoResponse {
  id: string;
  image: IStoredImage;
  caption?: string;
}

export interface IGalleryAlbumResponse {
  id: string;
  title: string;
  isPublished: boolean;
  photos: IGalleryPhotoResponse[];
}
