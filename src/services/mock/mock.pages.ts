/**
 * The mock's Program, Batches, Sponsors and FAQs: the same rows as
 * supabase/02_seed_data.sql (with the program details 07_public_pages.sql
 * adds), and batch counts worked out from the shared mock registrants.
 */
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type { IBatchRankingResponse } from "../../models/data/public/batches.response";
import type { IFaqTopicResponse } from "../../models/data/public/faqs.response";
import type { IProgramEntryResponse, IProgramResponse } from "../../models/data/public/program.response";
import type { ISponsorTierResponse } from "../../models/data/public/sponsors.response";
import { events, registrants } from "./mock.db";
import { mockResponse } from "./mock.utils";

/** As seeded: the evening mid-way, so every status shows. */
export const PROGRAM: IProgramEntryResponse[] = [
  { id: "1", time: "3:00 PM", title: "Registration and check-in", place: "Gym main entrance", status: "done", description: "Show your QR pass at the gym main entrance." },
  { id: "2", time: "5:00 PM", title: "Opening program", place: "Main stage", status: "now", description: "Invocation, national anthem and welcome remarks.", speaker: "SPCT Alumni Association President" },
  { id: "3", time: "6:00 PM", title: "Dinner and fellowship", place: "Gymnasium floor", status: "upcoming", description: "Dinner is served at your batch table." },
  { id: "4", time: "7:00 PM", title: "Recognition", place: "Main stage", status: "upcoming", description: "Honoring milestone batches and outstanding alumni.", speaker: "SPCT School President" },
  { id: "5", time: "7:30 PM", title: "Campus photo walk", place: "Quadrangle", status: "cancelled", description: "Cancelled because of rain. Batch photos move to the photo wall." },
  { id: "6", time: "8:00 PM", title: "Entertainment", place: "Main stage", status: "upcoming", description: "Live performances by alumni bands." },
  { id: "7", time: "9:00 PM", title: "Grand raffle", place: "Main stage", status: "upcoming", description: "Door prizes for checked-in alumni." },
];

export const SPONSORS: ISponsorTierResponse[] = [
  {
    name: "Gold",
    sponsors: [
      { id: "1", name: "Petrean Builders", description: "Built by Batch 1998 alumni in Toril.", websiteUrl: "https://example.com/petrean-builders", facebookUrl: "https://facebook.com/petrean-builders" },
      { id: "2", name: "Bayabas Bakeshop", description: "Bread and pastries for the homecoming dinner.", websiteUrl: "https://example.com/bayabas-bakeshop", facebookUrl: "https://facebook.com/bayabas-bakeshop" },
    ],
  },
  {
    name: "Silver",
    sponsors: [
      { id: "3", name: "Crossing Pharmacy", websiteUrl: "https://example.com/crossing-pharmacy" },
      { id: "4", name: "Toril Print Hub", websiteUrl: "https://example.com/toril-print-hub" },
      { id: "5", name: "Batch 2002 Alumni" },
      { id: "6", name: "Batch 2005 Alumni" },
    ],
  },
  {
    name: "Bronze",
    sponsors: ["Lipadas Farms", "Daliao Auto", "Batch 1990", "Batch 2010", "Mintal Eats", "Batch 1985"].map((name, i) => ({
      id: String(7 + i),
      name,
    })),
  },
];

const FAQS: IFaqTopicResponse[] = (
  [
    ["Registration", [
      ["Who can register?", "Any SPCT alumnus from any batch and department. Guests register under an alumnus."],
      ["I registered twice by mistake. What do I do?", "Contact the alumni office and we will merge or cancel the duplicate."],
    ]],
    ["Payment", [
      ["How can I pay?", "GCash, Maya, bank deposit or cash at the alumni office."],
      ["My payment was not accepted. What now?", "Check the email we sent for the reason, then tap Pay again in My registration."],
    ]],
    ["Guests", [["How many guests can I bring?", "Alumni + Guest allows up to 2 guests at ₱800 each. Alumni + Family allows up to 4 at ₱600 each."]]],
    ["Event Day", [["What time should I arrive?", "Check-in opens at 3:00 PM. The opening program starts at 5:00 PM."]]],
    ["Check-In", [["What do I show at the gate?", "Show the QR pass from your confirmation email or My registration. Staff can also find you by name."]]],
    ["Raffle", [["Who can join the raffle?", "Checked-in alumni and guests marked eligible. Winners must be present when drawn."]]],
    ["Parking", [["Is there parking?", "Yes, inside campus on a first-come basis. Drop-off is at the gym main entrance."]]],
    ["Program", [["Where can I see the program?", "On the Program page. On event day it shows what is happening now."]]],
    ["Contact", [["How do I reach the alumni office?", "Email alumni@spctalumni.org, Monday to Friday, 8 AM to 5 PM."]]],
  ] as [string, [string, string][]][]
).reduce<IFaqTopicResponse[]>((topics, [name, items]) => {
  const start = topics.reduce((n, t) => n + t.items.length, 0);
  topics.push({ name, items: items.map(([question, answer], i) => ({ id: String(start + i + 1), question, answer })) });
  return topics;
}, []);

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
    mockResponse({ startsAt: events[0].startsAt, venue: events[0].venue, items: PROGRAM }),

  getBatchRanking: (): Promise<IBatchRankingResponse> => mockResponse(batchRanking()),

  getSponsors: (): Promise<ISponsorTierResponse[]> => mockResponse(SPONSORS),

  getFaqs: (): Promise<IFaqTopicResponse[]> => mockResponse(FAQS),
};
