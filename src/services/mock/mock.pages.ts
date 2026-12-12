/**
 * The mock's Program, Sponsors and FAQs as the public pages read them, from
 * the CMS store (mock.cms.ts) staff edit, and batch counts worked out from
 * the shared mock registrants.
 */
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type { IBatchRankingResponse } from "../../models/data/public/batches.response";
import type { IFaqTopicResponse } from "../../models/data/public/faqs.response";
import type { IProgramItemStatus } from "../../models/data/cms/cms.response";
import type { IProgramEntryResponse, IProgramResponse, IProgramStatus } from "../../models/data/public/program.response";
import type { ISponsorTierResponse } from "../../models/data/public/sponsors.response";
import { faqTopicsOf, programOf, sponsorTiersOf } from "./mock.cms";
import { events, registrants } from "./mock.db";
import { mockResponse } from "./mock.utils";

const STATUS: Record<IProgramItemStatus, IProgramStatus> = {
  upcoming: "upcoming",
  happening_now: "now",
  completed: "done",
  cancelled: "cancelled",
};

/** "17:00" → "5:00 PM". */
export const clockLabel = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** The live event's program, as the public pages show it. */
export const publicProgram = (): IProgramEntryResponse[] =>
  programOf(events[0].id).map((item) => ({
    id: item.id,
    time: clockLabel(item.startTime),
    title: item.title,
    place: item.location ?? "",
    status: STATUS[item.status],
    description: item.description,
    speaker: item.speaker,
  }));

/** Visible sponsors by tier, top tier first; empty tiers left out. */
export const publicSponsors = (): ISponsorTierResponse[] =>
  sponsorTiersOf(events[0].id)
    .map((tier) => ({
      name: tier.name,
      sponsors: tier.sponsors
        .filter((s) => s.isVisible)
        .map(({ id, name, description, logo, websiteUrl, facebookUrl }) => ({
          id,
          name,
          description,
          logoUrl: logo?.url,
          websiteUrl,
          facebookUrl,
        })),
    }))
    .filter((tier) => tier.sponsors.length);

const publicFaqs = (): IFaqTopicResponse[] =>
  faqTopicsOf(events[0].id)
    .map((topic) => ({
      name: topic.name,
      items: topic.items.filter((f) => f.isPublished).map(({ id, question, answer }) => ({ id, question, answer })),
    }))
    .filter((topic) => topic.items.length);

const isConfirmed = (status: RegistrantStatusEnum) =>
  status === RegistrantStatusEnum.Verified || status === RegistrantStatusEnum.CheckedIn;

const batchRanking = (): IBatchRankingResponse => {
  // The same registrants the home page counts: a rejected one only while it can pay again.
  const live = registrants.filter((r) => r.status !== RegistrantStatusEnum.Rejected || r.proof);
  const counts = new Map<number, { registered: number; confirmed: number }>();
  live.forEach((r) => {
    const count = counts.get(r.batch) ?? { registered: 0, confirmed: 0 };
    count.registered += 1;
    if (isConfirmed(r.status)) count.confirmed += 1;
    counts.set(r.batch, count);
  });
  return {
    registered: live.length,
    batches: [...counts.entries()]
      .map(([batch, count]) => ({ batch, ...count }))
      .sort((a, b) => b.registered - a.registered || b.batch - a.batch),
  };
};

export const mockPagesApi = {
  getProgram: (): Promise<IProgramResponse> =>
    mockResponse({ startsAt: events[0].startsAt, venue: events[0].venue, items: publicProgram() }),

  getBatchRanking: (): Promise<IBatchRankingResponse> => mockResponse(batchRanking()),

  getSponsors: (): Promise<ISponsorTierResponse[]> => mockResponse(publicSponsors()),

  getFaqs: (): Promise<IFaqTopicResponse[]> => mockResponse(publicFaqs()),
};
