import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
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
} from "../../../models/data/cms/cms.request";
import CmsServices from "../../../services/data/cms/cms.services";
import { announcementsQueryKey } from "../public/announcement.hook";
import { faqsQueryKey, programQueryKey, sponsorsQueryKey } from "../public/pages.hook";
import { eventsQueryKey } from "../event/event.hook";
import { siteQueryKey } from "../public/public.hook";

export const cmsQueryKey = ["cms"];
const key = (area: string) => [...cmsQueryKey, area];

/**
 * A CMS change: refreshes the screen's own list and the public pages that
 * show the same content (the public site shares this query client).
 */
const useCmsMutation = <TRequest, TResponse>(
  mutationFn: (request: TRequest) => Promise<TResponse>,
  stale: QueryKey[],
) => {
  const queryClient = useQueryClient();
  return useMutation<TResponse, unknown, TRequest>({
    mutationFn,
    onSuccess: () => stale.forEach((queryKey) => queryClient.invalidateQueries({ queryKey })),
  });
};

const useEventQuery = <T>(area: string, eventId: string | null | undefined, fetch: (eventId: string) => Promise<T>) =>
  useQuery<T>({
    queryKey: [...key(area), eventId],
    queryFn: () => fetch(eventId!),
    enabled: eventId != null,
  });

export const useUploadImage = () =>
  useMutation<string, unknown, { bucket: IImageBucket; file: File }>({
    mutationFn: ({ bucket, file }) => CmsServices.uploadImage(bucket, file),
  });

// ─── Announcements ───────────────────────────────────────────────────────────

const announcementStale = [key("announcements"), announcementsQueryKey];

export const useCmsAnnouncements = (eventId?: string | null) =>
  useEventQuery("announcements", eventId, CmsServices.announcements.getAll);

export const useCmsAnnouncement = (id?: string) =>
  useQuery({
    queryKey: [...key("announcements"), "one", id],
    queryFn: () => CmsServices.announcements.get(id!),
    enabled: id != null,
  });

export const useSaveAnnouncement = () =>
  useCmsMutation((request: IAnnouncementSaveRequest) => CmsServices.announcements.save(request), announcementStale);

export const useDeleteAnnouncement = () =>
  useCmsMutation((id: string) => CmsServices.announcements.remove(id), announcementStale);

// ─── Program ─────────────────────────────────────────────────────────────────

const programStale = [key("program"), programQueryKey, siteQueryKey];

export const useCmsProgram = (eventId?: string | null) => useEventQuery("program", eventId, CmsServices.program.getAll);

export const useSaveProgramItem = () =>
  useCmsMutation((request: IProgramItemSaveRequest) => CmsServices.program.save(request), programStale);

export const useSetProgramStatus = () =>
  useCmsMutation((request: IProgramStatusRequest) => CmsServices.program.setStatus(request), programStale);

export const useDeleteProgramItem = () =>
  useCmsMutation((id: string) => CmsServices.program.remove(id), programStale);

// ─── Sponsors ────────────────────────────────────────────────────────────────

const sponsorStale = [key("sponsors"), sponsorsQueryKey, siteQueryKey];

export const useCmsSponsors = (eventId?: string | null) => useEventQuery("sponsors", eventId, CmsServices.sponsors.getAll);

export const useSaveSponsor = () =>
  useCmsMutation((request: ISponsorSaveRequest) => CmsServices.sponsors.save(request), sponsorStale);

export const useDeleteSponsor = () => useCmsMutation((id: string) => CmsServices.sponsors.remove(id), sponsorStale);

export const useSaveSponsorTier = () =>
  useCmsMutation((request: ISponsorTierSaveRequest) => CmsServices.sponsors.saveTier(request), sponsorStale);

export const useMoveSponsorTier = () =>
  useCmsMutation((request: ISponsorTierMoveRequest) => CmsServices.sponsors.moveTier(request), sponsorStale);

export const useDeleteSponsorTier = () =>
  useCmsMutation((id: string) => CmsServices.sponsors.removeTier(id), sponsorStale);

// ─── FAQs ────────────────────────────────────────────────────────────────────

const faqStale = [key("faqs"), faqsQueryKey];

export const useCmsFaqs = (eventId?: string | null) => useEventQuery("faqs", eventId, CmsServices.faqs.getAll);

export const useSaveFaq = () => useCmsMutation((request: IFaqSaveRequest) => CmsServices.faqs.save(request), faqStale);

export const useDeleteFaq = () => useCmsMutation((id: string) => CmsServices.faqs.remove(id), faqStale);

export const useSaveFaqTopic = () =>
  useCmsMutation((request: IFaqTopicSaveRequest) => CmsServices.faqs.saveTopic(request), faqStale);

export const useDeleteFaqTopic = () => useCmsMutation((id: string) => CmsServices.faqs.removeTopic(id), faqStale);

// ─── Homepage ────────────────────────────────────────────────────────────────

export const useCmsHomepage = (eventId?: string | null) => useEventQuery("homepage", eventId, CmsServices.homepage.get);

export const usePublishHomepage = () =>
  useCmsMutation((request: IHomepageSaveRequest) => CmsServices.homepage.publish(request), [
    key("homepage"),
    siteQueryKey,
    eventsQueryKey,
  ]);

// ─── Gallery ─────────────────────────────────────────────────────────────────

const galleryStale = [key("gallery")];

export const useCmsGallery = (eventId?: string | null) => useEventQuery("gallery", eventId, CmsServices.gallery.getAll);

export const useSaveGalleryAlbum = () =>
  useCmsMutation((request: IGalleryAlbumSaveRequest) => CmsServices.gallery.saveAlbum(request), galleryStale);

export const useDeleteGalleryAlbum = () =>
  useCmsMutation((id: string) => CmsServices.gallery.removeAlbum(id), galleryStale);

export const useAddGalleryPhotos = () =>
  useCmsMutation((request: IGalleryPhotosAddRequest) => CmsServices.gallery.addPhotos(request), galleryStale);

export const useSaveGalleryPhoto = () =>
  useCmsMutation((request: IGalleryPhotoSaveRequest) => CmsServices.gallery.savePhoto(request), galleryStale);

export const useDeleteGalleryPhoto = () =>
  useCmsMutation((id: string) => CmsServices.gallery.removePhoto(id), galleryStale);
