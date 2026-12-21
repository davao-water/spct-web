import { useMemo } from "react";
import { findAnnouncement, toAnnouncementList } from "../../../utils/spct.content.utils";
import { usePublicContent } from "../spct/spct.content.public.hook";

/** Kept for the v1 CMS hook, which still marks it stale after an edit. */
export const announcementsQueryKey = ["public", "announcements"];

/** Published announcements (pinned first, then newest) and the categories to filter by. */
export const useAnnouncements = () => {
  const { data: content, isLoading, error } = usePublicContent();
  const data = useMemo(() => (content ? toAnnouncementList(content) : undefined), [content]);
  return { data, isLoading, error };
};

/** One announcement to read; `notFound` once the content is in and nothing has that address. */
export const useAnnouncement = (slug: string | undefined) => {
  const { data: content, isLoading, error } = usePublicContent();
  const data = useMemo(() => (content && slug ? findAnnouncement(content, slug) : undefined), [content, slug]);
  return { data, isLoading, error, notFound: !!content && !data };
};
