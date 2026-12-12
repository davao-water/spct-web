/**
 * The staff CMS screens against Supabase: the admin_cms_* / admin_save_* /
 * admin_delete_* functions in supabase/08_admin_cms.sql, and uploads to the
 * public image buckets. Same shapes as the mock (mock.cms.ts).
 */
import type {
  IAnnouncementSaveRequest,
  IFaqSaveRequest,
  IFaqTopicSaveRequest,
  IGalleryAlbumSaveRequest,
  IGalleryPhotoSaveRequest,
  IGalleryPhotosAddRequest,
  IHomepageSaveRequest,
  IImageBucket,
  IProgramItemSaveRequest,
  IProgramStatusRequest,
  ISponsorSaveRequest,
  ISponsorTierMoveRequest,
  ISponsorTierSaveRequest,
} from "../../models/data/cms/cms.request";
import type {
  IAdminAnnouncementListResponse,
  IAdminAnnouncementResponse,
  IAdminFaqResponse,
  IAdminFaqTopicResponse,
  IAdminProgramItemResponse,
  IAdminSponsorResponse,
  IAdminSponsorTierResponse,
  IGalleryAlbumResponse,
  IHomepageResponse,
  IStoredImage,
} from "../../models/data/cms/cms.response";
import { callRpc, publicFileUrl, staffClient, toApiError } from "../../utils/supabase.utils";

/** The database stores "bucket/file"; the screens need a URL to show. */
const withUrl = (image?: IStoredImage): IStoredImage | undefined =>
  image && { path: image.path, url: publicFileUrl(image.path) ?? image.path };

const announcementWithUrl = (a: IAdminAnnouncementResponse): IAdminAnnouncementResponse => ({ ...a, cover: withUrl(a.cover) });
const sponsorWithUrl = (s: IAdminSponsorResponse): IAdminSponsorResponse => ({ ...s, logo: withUrl(s.logo) });

const rpc = <T>(fn: string, args?: Record<string, unknown>) => callRpc<T>(staffClient(), fn, args);

/** A file name the bucket will take: no spaces or odd characters, never twice. */
const storageName = (file: File) => {
  const dot = file.name.lastIndexOf(".");
  const ext = dot > 0 ? file.name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "jpg";
  return `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext || "jpg"}`;
};

export const supabaseCmsApi = {
  uploadImage: async (bucket: IImageBucket, file: File): Promise<string> => {
    const name = storageName(file);
    const { error } = await staffClient().storage.from(bucket).upload(name, file, { contentType: file.type });
    if (error) throw toApiError(error);
    return `${bucket}/${name}`;
  },

  announcements: {
    getAll: async (eventId: string): Promise<IAdminAnnouncementListResponse> => {
      const list = await rpc<IAdminAnnouncementListResponse>("admin_cms_announcements", { p_event_id: eventId });
      return { ...list, items: list.items.map(announcementWithUrl) };
    },
    get: async (id: string) =>
      announcementWithUrl(await rpc<IAdminAnnouncementResponse>("admin_cms_announcement", { p_id: id })),
    save: async (request: IAnnouncementSaveRequest) =>
      announcementWithUrl(await rpc<IAdminAnnouncementResponse>("admin_save_announcement", { p: request })),
    remove: (id: string) => rpc<null>("admin_delete_announcement", { p_id: id }),
  },

  program: {
    getAll: (eventId: string) => rpc<IAdminProgramItemResponse[]>("admin_cms_program", { p_event_id: eventId }),
    save: (request: IProgramItemSaveRequest) => rpc<IAdminProgramItemResponse>("admin_save_program_item", { p: request }),
    setStatus: ({ id, status }: IProgramStatusRequest) =>
      rpc<null>("admin_set_program_status", { p_id: id, p_status: status }),
    remove: (id: string) => rpc<null>("admin_delete_program_item", { p_id: id }),
  },

  sponsors: {
    getAll: async (eventId: string) => {
      const tiers = await rpc<IAdminSponsorTierResponse[]>("admin_cms_sponsors", { p_event_id: eventId });
      return tiers.map((tier) => ({ ...tier, sponsors: tier.sponsors.map(sponsorWithUrl) }));
    },
    save: async (request: ISponsorSaveRequest) =>
      sponsorWithUrl(await rpc<IAdminSponsorResponse>("admin_save_sponsor", { p: request })),
    remove: (id: string) => rpc<null>("admin_delete_sponsor", { p_id: id }),
    saveTier: ({ eventId, id, name }: ISponsorTierSaveRequest) =>
      rpc<null>("admin_save_sponsor_tier", { p_event_id: eventId, p_id: id ?? null, p_name: name }),
    moveTier: ({ id, direction }: ISponsorTierMoveRequest) =>
      rpc<null>("admin_move_sponsor_tier", { p_id: id, p_direction: direction }),
    removeTier: (id: string) => rpc<null>("admin_delete_sponsor_tier", { p_id: id }),
  },

  faqs: {
    getAll: (eventId: string) => rpc<IAdminFaqTopicResponse[]>("admin_cms_faqs", { p_event_id: eventId }),
    save: (request: IFaqSaveRequest) => rpc<IAdminFaqResponse>("admin_save_faq", { p: request }),
    remove: (id: string) => rpc<null>("admin_delete_faq", { p_id: id }),
    saveTopic: ({ eventId, id, name }: IFaqTopicSaveRequest) =>
      rpc<string>("admin_save_faq_topic", { p_event_id: eventId, p_id: id ?? null, p_name: name }),
    removeTopic: (id: string) => rpc<null>("admin_delete_faq_topic", { p_id: id }),
  },

  homepage: {
    get: (eventId: string) => rpc<IHomepageResponse>("admin_cms_homepage", { p_event_id: eventId }),
    publish: (request: IHomepageSaveRequest) => rpc<IHomepageResponse>("admin_publish_homepage", { p: request }),
  },

  gallery: {
    getAll: async (eventId: string) => {
      const albums = await rpc<IGalleryAlbumResponse[]>("admin_cms_gallery", { p_event_id: eventId });
      return albums.map((album) => ({
        ...album,
        photos: album.photos.map((photo) => ({ ...photo, image: withUrl(photo.image)! })),
      }));
    },
    saveAlbum: ({ eventId, id, title, isPublished }: IGalleryAlbumSaveRequest) =>
      rpc<string>("admin_save_gallery_album", {
        p_event_id: eventId,
        p_id: id ?? null,
        p_title: title,
        p_is_published: isPublished,
      }),
    removeAlbum: (id: string) => rpc<null>("admin_delete_gallery_album", { p_id: id }),
    addPhotos: ({ albumId, paths }: IGalleryPhotosAddRequest) =>
      rpc<null>("admin_add_gallery_photos", { p_album_id: albumId, p_paths: paths }),
    savePhoto: ({ id, caption }: IGalleryPhotoSaveRequest) =>
      rpc<null>("admin_save_gallery_photo", { p_id: id, p_caption: caption ?? null }),
    removePhoto: (id: string) => rpc<null>("admin_delete_gallery_photo", { p_id: id }),
  },
};
