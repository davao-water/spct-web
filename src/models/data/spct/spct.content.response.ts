import type { ISpctPage } from "./spct.common.model";
import type { ContentSection, ContentState, IContentPayload } from "./spct.content.request";

export interface IContentWindow {
  revision: number;
  publishAt?: string;
  endAt?: string;
}

/** A row of GET /content: the newest revision's title, and what is live, scheduled and drafted. */
export interface IContentEntry {
  id: string;
  section: ContentSection;
  position: number;
  version: number;
  title: string;
  state: ContentState;
  /** The newest revision. */
  revision: number;
  updatedAt?: string;
  updatedBy?: string;
  live?: IContentWindow;
  scheduled?: IContentWindow;
  draftRevision?: number;
}

export type ContentCounts = Record<"published" | "draft" | "scheduled" | "archived" | "expired", number>;

/** Counts are across every section, whatever the filter. */
export interface IContentListResponse extends ISpctPage<IContentEntry> {
  counts: ContentCounts;
}

export type RevisionState = "draft" | "scheduled" | "live" | "retired";

export interface IContentRevision {
  revision: number;
  state: RevisionState;
  payload: IContentPayload;
  publishAt?: string;
  endAt?: string;
  savedAt?: string;
  by: string;
}

/** GET /content/{id}: revisions newest first. */
export interface IContentDetail {
  section: ContentSection;
  position: number;
  archivedAt?: string;
  revisions: IContentRevision[];
}

/** A published entry as the public site gets it: the payload plus its place, and a plain summary. */
export interface IPublicContentEntry extends IContentPayload {
  id: string;
  section: ContentSection;
  position: number;
  publishedAt: string;
  endAt?: string;
  summary: string;
  /** Merchandise features only. */
  product?: { id: string; name: string; code: string; category: string; price: number; description?: string };
}

/** GET /content/{id}/preview: the whole site as it would be with one revision in place. */
export interface IContentPreview {
  sections: Record<ContentSection, IPublicContentEntry[]>;
  previewOf: { id: string; revision: number };
}

/** The `data` of a draft write. */
export interface IContentDraftResult {
  revision: number;
  section: ContentSection;
}

export interface IContentPublishResult {
  revision: number;
  publishAt: string;
  endAt?: string;
}
