import { useQuery } from "@tanstack/react-query";
import type {
  IAnnouncementListResponse,
  IAnnouncementResponse,
} from "../../../models/data/public/announcement.response";
import PublicServices from "../../../services/data/public/public.services";

export const announcementsQueryKey = ["public", "announcements"];

// Announcements change a few times a month; keep them while the visitor browses.
const STALE_MS = 5 * 60_000;
const GC_MS = 30 * 60_000;

/** Published announcements, newest first, and the categories to filter by. */
export const useAnnouncements = () =>
  useQuery<IAnnouncementListResponse>({
    queryKey: announcementsQueryKey,
    queryFn: () => PublicServices.getAnnouncements(),
    staleTime: STALE_MS,
    gcTime: GC_MS,
  });

/** One announcement to read. */
export const useAnnouncement = (slug: string | undefined) =>
  useQuery<IAnnouncementResponse>({
    queryKey: [...announcementsQueryKey, slug],
    queryFn: () => PublicServices.getAnnouncement(slug!),
    enabled: !!slug,
    staleTime: STALE_MS,
    gcTime: GC_MS,
  });
