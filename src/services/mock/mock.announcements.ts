/**
 * The mock's announcements: the same rows as supabase/02_seed_data.sql after
 * supabase/06_public_announcements.sql moves them before the May 2027 event.
 * The raffle post is scheduled for after the event, so it stays hidden.
 */
import type {
  IAnnouncementCategoryResponse,
  IAnnouncementListResponse,
  IAnnouncementResponse,
  IAnnouncementSummaryResponse,
} from "../../models/data/public/announcement.response";
import { myRegistrationPath } from "../../routes/common/main.route";
import { mockError, mockResponse } from "./mock.utils";

const CATEGORIES: IAnnouncementCategoryResponse[] = [
  { slug: "important", name: "Important" },
  { slug: "registration", name: "Registration" },
  { slug: "program", name: "Program" },
  { slug: "sponsors", name: "Sponsors" },
  { slug: "event-update", name: "Event Update" },
  { slug: "general", name: "General" },
];

const category = (slug: string) => CATEGORIES.find((c) => c.slug === slug) ?? CATEGORIES[5];

type IMockAnnouncement = Omit<IAnnouncementResponse, "more">;

const ANNOUNCEMENTS: IMockAnnouncement[] = [
  {
    id: "1",
    slug: "verify-your-payment-early",
    category: category("important"),
    title: "Verify your payment early",
    summary: "Send your reference number and proof before 30 Apr so your QR pass is ready.",
    publishedAt: "2026-11-02T09:00:00+08:00",
    body: [
      "Every payment is checked by hand. Early proof means your QR pass works on the first scan.",
      "## How to send it",
      `1. Open [My registration](${myRegistrationPath}).\n2. Add your reference number and payment date.\n3. Upload a clear photo of the receipt.`,
      "> **Paid by cash?** The alumni office logs it for you. Nothing to upload.",
    ].join("\n\n"),
  },
  {
    id: "2",
    slug: "1-000-petreans-are-coming-home",
    category: category("registration"),
    title: "1,000 Petreans are coming home",
    summary: "Registrations just passed one thousand. See which batches are leading.",
    publishedAt: "2026-10-28T10:00:00+08:00",
    body: "Registrations just passed **1,000**. Check the Batches page to see where your batch ranks.",
  },
  {
    id: "3",
    slug: "the-program-is-out",
    category: category("program"),
    title: "The program is out",
    summary: "Doors open at 3 PM. Dinner, recognition, entertainment and the grand raffle follow.",
    publishedAt: "2026-10-20T16:00:00+08:00",
    body: "The full program for 16 May is now on the Program page.",
  },
  {
    id: "4",
    slug: "welcome-our-sponsors",
    category: category("sponsors"),
    title: "Welcome, our sponsors",
    summary: "Thank you to the businesses and batches making the night possible.",
    publishedAt: "2026-10-15T10:00:00+08:00",
    body: "Meet our Gold, Silver and Bronze sponsors on the Sponsors page.",
  },
  {
    id: "5",
    slug: "parking-plan-for-16-may",
    category: category("event-update"),
    title: "Parking plan for 16 May",
    summary: "Where to park and drop off on event day.",
    publishedAt: "2026-10-10T10:00:00+08:00",
    body: "Parking is available inside campus on a first-come basis. Drop-off is at the gym main entrance.",
  },
  {
    id: "6",
    slug: "registration-is-open",
    category: category("general"),
    title: "Registration is open",
    summary: "Register online and get your QR pass.",
    publishedAt: "2026-10-01T08:00:00+08:00",
    body: "Registration for the 2027 Grand Alumni Homecoming is now open.",
  },
  {
    id: "7",
    slug: "raffle-winners-and-photos",
    category: category("general"),
    title: "Raffle winners and photos",
    summary: "See who won and browse photos from the night.",
    publishedAt: "2027-05-18T09:00:00+08:00",
    body: "The full list of raffle winners and the photo gallery are now up.",
  },
];

/** Published ones only, newest first — what public_announcements() returns. */
const visible = () =>
  ANNOUNCEMENTS.filter((a) => Date.parse(a.publishedAt) <= Date.now()).sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );

const summaryOf = (a: IMockAnnouncement): IAnnouncementSummaryResponse => ({
  id: a.id,
  slug: a.slug,
  category: a.category,
  title: a.title,
  summary: a.summary,
  publishedAt: a.publishedAt,
  coverUrl: a.coverUrl,
});

export const mockAnnouncementsApi = {
  getAnnouncements: (): Promise<IAnnouncementListResponse> =>
    mockResponse({ categories: CATEGORIES, items: visible().map(summaryOf) }),

  getAnnouncement: (slug: string): Promise<IAnnouncementResponse> => {
    const list = visible();
    const found = list.find((a) => a.slug === slug);
    if (!found) return mockError(404, "That announcement isn’t published.");
    return mockResponse({
      ...found,
      more: list.filter((a) => a.id !== found.id).slice(0, 2).map(summaryOf),
    });
  },
};
