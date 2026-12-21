import { useMemo } from "react";
import { useSearchParams } from "react-router";
import type {
  IAnnouncementCategoryResponse,
  IAnnouncementSummaryResponse,
} from "../../models/data/public/announcement.response";
import { announcementPath } from "../../routes/common/main.route";
import { formatShortDate } from "../../utils/format.utils";
import { useAnnouncements } from "../data/public/announcement.hook";

/** An announcement as a card or link draws it. */
export interface IAnnouncementCardView {
  id: string;
  to: string;
  category: IAnnouncementCategoryResponse;
  title: string;
  summary: string;
  dateLabel: string;
  coverUrl?: string;
  /** Staff pinned it: it stays first whatever its date. */
  pinned: boolean;
}

export const toCardView = (item: IAnnouncementSummaryResponse & { pinned?: boolean }): IAnnouncementCardView => ({
  id: item.id,
  to: announcementPath(item.slug),
  category: item.category,
  title: item.title,
  summary: item.summary,
  dateLabel: formatShortDate(item.publishedAt),
  coverUrl: item.coverUrl,
  pinned: !!item.pinned,
});

export interface IFilterChip {
  /** Category slug; null for All. */
  slug: string | null;
  label: string;
  on: boolean;
}

/** Kept in the address (?category=…) so a filtered list can be shared or reopened. */
const CATEGORY_PARAM = "category";

/** The Announcements page: category chips, the first (pinned, else newest) featured, the rest in a grid. */
export const useAnnouncementsPage = () => {
  const { data, isLoading } = useAnnouncements();
  const [params, setParams] = useSearchParams();

  const view = useMemo(() => {
    if (!data) return undefined;
    // Only categories with something to show, so no chip leads to an empty list.
    const used = data.categories.filter((c) => data.items.some((item) => item.category.slug === c.slug));
    const wanted = params.get(CATEGORY_PARAM);
    const active = used.some((c) => c.slug === wanted) ? wanted : null;
    const cards = data.items.filter((item) => !active || item.category.slug === active).map(toCardView);

    const chips: IFilterChip[] = [
      { slug: null, label: "All", on: active === null },
      ...used.map((c) => ({ slug: c.slug, label: c.name, on: c.slug === active })),
    ];
    return { chips, featured: cards[0], rest: cards.slice(1) };
  }, [data, params]);

  const pick = (slug: string | null) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (slug) next.set(CATEGORY_PARAM, slug);
        else next.delete(CATEGORY_PARAM);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return { view, isLoading, pick };
};

/** The first few (pinned, then newest), for the home page's Latest news. */
export const useLatestAnnouncements = (count: number) => {
  const { data } = useAnnouncements();
  return useMemo(() => (data?.items ?? []).slice(0, count).map(toCardView), [data, count]);
};
