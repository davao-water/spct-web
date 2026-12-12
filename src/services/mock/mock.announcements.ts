/**
 * The mock's public announcements: the published rows of the CMS store
 * (mock.cms.ts), so what staff publish shows here until reload. The raffle
 * post is scheduled for after the event, so it stays hidden.
 */
import type {
  IAnnouncementCategoryResponse,
  IAnnouncementListResponse,
  IAnnouncementResponse,
  IAnnouncementSummaryResponse,
} from "../../models/data/public/announcement.response";
import { announcements, CATEGORIES, publishedAnnouncements } from "./mock.cms";
import { mockError, mockResponse } from "./mock.utils";

type IStored = (typeof announcements)[number];

const categoryOf = (a: IStored): IAnnouncementCategoryResponse => {
  const found = CATEGORIES.find((c) => c.id === a.categoryId) ?? CATEGORIES[CATEGORIES.length - 1];
  return { slug: found.slug, name: found.name };
};

const summaryOf = (a: IStored): IAnnouncementSummaryResponse => ({
  id: a.id,
  slug: a.slug,
  category: categoryOf(a),
  title: a.title,
  summary: a.summary,
  publishedAt: a.publishAt!,
  coverUrl: a.cover?.url,
});

export const mockAnnouncementsApi = {
  getAnnouncements: (): Promise<IAnnouncementListResponse> =>
    mockResponse({
      categories: CATEGORIES.map(({ slug, name }) => ({ slug, name })),
      items: publishedAnnouncements().map(summaryOf),
    }),

  getAnnouncement: (slug: string): Promise<IAnnouncementResponse> => {
    const list = publishedAnnouncements();
    const found = list.find((a) => a.slug === slug);
    if (!found) return mockError(404, "That announcement isn’t published.");
    return mockResponse({
      ...summaryOf(found),
      body: found.body,
      more: list.filter((a) => a.id !== found.id).slice(0, 2).map(summaryOf),
    });
  },
};
