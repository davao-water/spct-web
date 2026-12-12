/** A category staff file announcements under ("Important", "Event Update"…). */
export interface IAnnouncementCategoryResponse {
  /** Stable key: "important", "registration", "event-update"… */
  slug: string;
  name: string;
}

/** An announcement as a card shows it: no body. */
export interface IAnnouncementSummaryResponse {
  id: string;
  /** The article's address: /announcements/<slug>. */
  slug: string;
  category: IAnnouncementCategoryResponse;
  title: string;
  /** May be empty. */
  summary: string;
  /** ISO time it went (or goes) public. */
  publishedAt: string;
  coverUrl?: string;
}

/** The published announcements, newest first, and the categories to filter by. */
export interface IAnnouncementListResponse {
  /** In the staff's order; may include categories with nothing published. */
  categories: IAnnouncementCategoryResponse[];
  items: IAnnouncementSummaryResponse[];
}

/** One announcement to read, and a couple of others to read next. */
export interface IAnnouncementResponse extends IAnnouncementSummaryResponse {
  /**
   * Markdown: paragraphs, "## " headings, "1. " and "- " lists, "> " notes,
   * **bold** and [links](/path).
   */
  body: string;
  /** The latest other announcements, newest first (up to two). */
  more: IAnnouncementSummaryResponse[];
}
