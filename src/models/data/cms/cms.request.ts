import type {
  IAnnouncementStatus,
  IHomepageHighlight,
  IHomepageSectionKey,
  IHomepageState,
  IProgramItemStatus,
} from "./cms.response";

/** Every CMS call is for one event. */
interface IEventScoped {
  eventId: string;
}

/** Leave `id` out to create. */
interface ISave {
  id?: string;
}

/** Where an upload goes; each is a public bucket. */
export type IImageBucket = "announcements" | "sponsors" | "gallery" | "raffle";

export interface IAnnouncementSaveRequest extends IEventScoped, ISave {
  title: string;
  summary: string;
  body: string;
  categoryId?: string;
  /** "published" with a later publishAt is stored as scheduled. */
  status: Exclude<IAnnouncementStatus, "scheduled">;
  publishAt?: string;
  coverPath?: string;
}

export interface IProgramItemSaveRequest extends IEventScoped, ISave {
  startTime: string;
  endTime?: string;
  title: string;
  location?: string;
  speaker?: string;
  description?: string;
  status: IProgramItemStatus;
}

export interface IProgramStatusRequest {
  id: string;
  status: IProgramItemStatus;
}

export interface ISponsorSaveRequest extends IEventScoped, ISave {
  tierId: string;
  name: string;
  description?: string;
  logoPath?: string;
  websiteUrl?: string;
  facebookUrl?: string;
  isVisible: boolean;
}

export interface ISponsorTierSaveRequest extends IEventScoped, ISave {
  name: string;
}

/** Moves a tier one place up or down. */
export interface ISponsorTierMoveRequest {
  id: string;
  direction: "up" | "down";
}

export interface IFaqSaveRequest extends IEventScoped, ISave {
  topicId: string;
  question: string;
  answer: string;
  isPublished: boolean;
}

export interface IFaqTopicSaveRequest extends IEventScoped, ISave {
  name: string;
}

export interface IHomepageSaveRequest extends IEventScoped {
  themeTitle: string;
  lineAboveTitle: string;
  slogan: string;
  highlightsIntro: string;
  highlights: IHomepageHighlight[];
  sections: { key: IHomepageSectionKey; isVisible: boolean }[];
  state: IHomepageState;
}

export interface IGalleryAlbumSaveRequest extends IEventScoped, ISave {
  title: string;
  isPublished: boolean;
}

export interface IGalleryPhotosAddRequest {
  albumId: string;
  /** Storage paths from uploadImage. */
  paths: string[];
}

export interface IGalleryPhotoSaveRequest {
  id: string;
  caption?: string;
}
