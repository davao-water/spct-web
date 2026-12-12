import { useMemo, useState } from "react";
import { message } from "antd";
import type { IStatusTone } from "../../components/common/status/StatusPill";
import type { IAdminAnnouncementResponse, IAnnouncementStatus } from "../../models/data/cms/cms.response";
import { useCmsAnnouncements, useDeleteAnnouncement } from "../data/cms/cms.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError } from "./cms.common.hook";

export const ANNOUNCEMENT_STATUSES: { value: IAnnouncementStatus; label: string; tone: IStatusTone }[] = [
  { value: "published", label: "Published", tone: "success" },
  { value: "scheduled", label: "Scheduled", tone: "brand" },
  { value: "draft", label: "Draft", tone: "warning" },
  { value: "archived", label: "Archived", tone: "neutral" },
];

export const announcementStatus = (status: IAnnouncementStatus) =>
  ANNOUNCEMENT_STATUSES.find((s) => s.value === status) ?? ANNOUNCEMENT_STATUSES[2];

const matches = (a: IAdminAnnouncementResponse, query: string) =>
  !query || `${a.title} ${a.summary}`.toLowerCase().includes(query.toLowerCase());

/** CMS · Announcements: the list with search, category and status filters. */
export const useAnnouncementsCmsHook = () => {
  const { eventId } = useCurrentEventHook();
  const list = useCmsAnnouncements(eventId);
  const remove = useDeleteAnnouncement();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string>();
  const [status, setStatus] = useState<IAnnouncementStatus>();

  const items = useMemo(() => list.data?.items ?? [], [list.data]);
  const categories = list.data?.categories ?? [];

  const subtitle = list.data
    ? ANNOUNCEMENT_STATUSES.map((s) => [items.filter((a) => a.status === s.value).length, s.label.toLowerCase()] as const)
        .filter(([n]) => n > 0)
        .map(([n, label]) => `${n} ${label}`)
        .join(" · ") || "No announcements yet"
    : "";

  return {
    subtitle,
    categories,
    categoryName: (id?: string) => categories.find((c) => c.id === id)?.name,
    rows: items.filter(
      (a) => matches(a, search.trim()) && (!categoryId || a.categoryId === categoryId) && (!status || a.status === status),
    ),
    isLoading: list.isLoading,
    error: list.error,
    refetch: list.refetch,
    search,
    setSearch,
    categoryId,
    setCategoryId,
    status,
    setStatus,
    isFiltered: Boolean(search.trim() || categoryId || status),
    clearFilters: () => {
      setSearch("");
      setCategoryId(undefined);
      setStatus(undefined);
    },
    remove: (id: string) =>
      remove.mutate(id, { onSuccess: () => message.success("Announcement deleted."), onError: showCmsError }),
  };
};
