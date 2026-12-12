/**
 * The mock's CMS content, in the shapes staff edit: the same rows as
 * supabase/02_seed_data.sql (moved to the May 2027 event by 06 and 07). The
 * public mock (mock.announcements.ts, mock.pages.ts, mock.public.ts) reads
 * the same rows, so a staff edit shows on the public site until reload.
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
  IAnnouncementCategory,
  IGalleryAlbumResponse,
  IGalleryPhotoResponse,
  IHomepageResponse,
  IHomepageSection,
  IStoredImage,
} from "../../models/data/cms/cms.response";
import { myRegistrationPath } from "../../routes/common/main.route";
import { events } from "./mock.db";
import { mockError, mockResponse } from "./mock.utils";

/** Only the live event has content; the others answer empty. */
const LIVE = "1";
const AUTHOR = "Maricel Dagohoy";

let lastId = 1000;
const nextId = () => String(++lastId);
const now = () => new Date().toISOString();

/** A row without the keys only the store needs. */
const omit = <T extends object, K extends keyof T>(row: T, key: K): Omit<T, K> => {
  const copy = { ...row };
  delete copy[key];
  return copy;
};

const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "announcement";

/** A placeholder picture for a seeded path, so the screens show images. */
const seeded = (path: string, label: string): IStoredImage => ({
  path,
  url: `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="#6B1E2A"/><text x="400" y="320" font-family="sans-serif" font-size="56" fill="#F6E7C1" text-anchor="middle">${label}</text></svg>`,
  )}`,
});

// ─── Announcements ───────────────────────────────────────────────────────────

export const CATEGORIES: IAnnouncementCategory[] = [
  ["important", "Important"],
  ["registration", "Registration"],
  ["program", "Program"],
  ["sponsors", "Sponsors"],
  ["event-update", "Event Update"],
  ["general", "General"],
].map(([slug, name], i) => ({ id: String(i + 1), slug, name }));

const categoryId = (slug: string) => CATEGORIES.find((c) => c.slug === slug)!.id;

type IStoredAnnouncement = IAdminAnnouncementResponse & { eventId: string };

const announcement = (
  id: string,
  slug: string,
  category: string,
  title: string,
  summary: string,
  publishAt: string,
  body: string,
  status: IAdminAnnouncementResponse["status"] = "published",
): IStoredAnnouncement => ({
  eventId: LIVE,
  id,
  slug,
  title,
  summary,
  body,
  categoryId: categoryId(category),
  status,
  publishAt,
  authorName: AUTHOR,
  updatedAt: publishAt,
});

export const announcements: IStoredAnnouncement[] = [
  announcement(
    "1",
    "verify-your-payment-early",
    "important",
    "Verify your payment early",
    "Send your reference number and proof before 30 Apr so your QR pass is ready.",
    "2026-11-02T09:00:00+08:00",
    [
      "Every payment is checked by hand. Early proof means your QR pass works on the first scan.",
      "## How to send it",
      `1. Open [My registration](${myRegistrationPath}).\n2. Add your reference number and payment date.\n3. Upload a clear photo of the receipt.`,
      "> **Paid by cash?** The alumni office logs it for you. Nothing to upload.",
    ].join("\n\n"),
  ),
  announcement(
    "2",
    "1-000-petreans-are-coming-home",
    "registration",
    "1,000 Petreans are coming home",
    "Registrations just passed one thousand. See which batches are leading.",
    "2026-10-28T10:00:00+08:00",
    "Registrations just passed **1,000**. Check the Batches page to see where your batch ranks.",
  ),
  announcement(
    "3",
    "the-program-is-out",
    "program",
    "The program is out",
    "Doors open at 3 PM. Dinner, recognition, entertainment and the grand raffle follow.",
    "2026-10-20T16:00:00+08:00",
    "The full program for 16 May is now on the Program page.",
  ),
  announcement(
    "4",
    "welcome-our-sponsors",
    "sponsors",
    "Welcome, our sponsors",
    "Thank you to the businesses and batches making the night possible.",
    "2026-10-15T10:00:00+08:00",
    "Meet our Gold, Silver and Bronze sponsors on the Sponsors page.",
  ),
  announcement(
    "5",
    "parking-plan-for-16-may",
    "event-update",
    "Parking plan for 16 May",
    "Where to park and drop off on event day.",
    "2026-10-10T10:00:00+08:00",
    "Parking is available inside campus on a first-come basis. Drop-off is at the gym main entrance.",
  ),
  announcement(
    "6",
    "registration-is-open",
    "general",
    "Registration is open",
    "Register online and get your QR pass.",
    "2026-10-01T08:00:00+08:00",
    "Registration for the 2027 Grand Alumni Homecoming is now open.",
  ),
  announcement(
    "7",
    "raffle-winners-and-photos",
    "general",
    "Raffle winners and photos",
    "See who won and browse photos from the night.",
    "2027-05-18T09:00:00+08:00",
    "The full list of raffle winners and the photo gallery are now up.",
    "scheduled",
  ),
];

/** Scheduled is only "published, not yet": it turns published once its time comes. */
const statusNow = (a: IStoredAnnouncement): IAdminAnnouncementResponse["status"] =>
  a.status === "scheduled" && a.publishAt && Date.parse(a.publishAt) <= Date.now() ? "published" : a.status;

/** What the public site shows: published (or scheduled and due), newest first. */
export const publishedAnnouncements = () =>
  announcements
    .filter((a) => a.eventId === LIVE && statusNow(a) === "published")
    .sort((a, b) => Date.parse(b.publishAt!) - Date.parse(a.publishAt!));

const toAnnouncement = (a: IStoredAnnouncement): IAdminAnnouncementResponse => ({
  ...omit(a, "eventId"),
  status: statusNow(a),
});

// ─── Program ─────────────────────────────────────────────────────────────────

type IStoredProgramItem = IAdminProgramItemResponse & { eventId: string };

/** As seeded: the evening mid-way, so every status shows. */
export const programItems: IStoredProgramItem[] = (
  [
    ["15:00", "16:30", "Registration and check-in", "Gym main entrance", undefined, "Show your QR pass at the gym main entrance.", "completed"],
    ["17:00", "17:45", "Opening program", "Main stage", "SPCT Alumni Association President", "Invocation, national anthem and welcome remarks.", "happening_now"],
    ["18:00", "19:00", "Dinner and fellowship", "Gymnasium floor", undefined, "Dinner is served at your batch table.", "upcoming"],
    ["19:00", "19:30", "Recognition", "Main stage", "SPCT School President", "Honoring milestone batches and outstanding alumni.", "upcoming"],
    ["19:30", "20:00", "Campus photo walk", "Quadrangle", undefined, "Cancelled because of rain. Batch photos move to the photo wall.", "cancelled"],
    ["20:00", "21:00", "Entertainment", "Main stage", undefined, "Live performances by alumni bands.", "upcoming"],
    ["21:00", "22:00", "Grand raffle", "Main stage", undefined, "Door prizes for checked-in alumni.", "upcoming"],
  ] as const
).map(([startTime, endTime, title, location, speaker, description, status], i) => ({
  eventId: LIVE,
  id: String(i + 1),
  startTime,
  endTime,
  title,
  location,
  speaker,
  description,
  status,
}));

const byStartTime = (a: { startTime: string }, b: { startTime: string }) => a.startTime.localeCompare(b.startTime);

export const programOf = (eventId: string) =>
  programItems.filter((item) => item.eventId === eventId).sort(byStartTime);

// ─── Sponsors ────────────────────────────────────────────────────────────────

type IStoredTier = { eventId: string; id: string; name: string };

export const sponsorTiers: IStoredTier[] = ["Gold", "Silver", "Bronze"].map((name, i) => ({
  eventId: LIVE,
  id: String(i + 1),
  name,
}));

export const sponsors: IAdminSponsorResponse[] = [
  { id: "1", tierId: "1", name: "Petrean Builders", description: "Built by Batch 1998 alumni in Toril.", websiteUrl: "https://example.com/petrean-builders", facebookUrl: "https://facebook.com/petrean-builders", isVisible: true },
  { id: "2", tierId: "1", name: "Bayabas Bakeshop", description: "Bread and pastries for the homecoming dinner.", websiteUrl: "https://example.com/bayabas-bakeshop", facebookUrl: "https://facebook.com/bayabas-bakeshop", isVisible: true },
  { id: "3", tierId: "2", name: "Crossing Pharmacy", websiteUrl: "https://example.com/crossing-pharmacy", isVisible: true },
  { id: "4", tierId: "2", name: "Toril Print Hub", websiteUrl: "https://example.com/toril-print-hub", isVisible: true },
  { id: "5", tierId: "2", name: "Batch 2002 Alumni", isVisible: true },
  { id: "6", tierId: "2", name: "Batch 2005 Alumni", isVisible: true },
  ...["Lipadas Farms", "Daliao Auto", "Batch 1990", "Batch 2010", "Mintal Eats", "Batch 1985"].map((name, i) => ({
    id: String(7 + i),
    tierId: "3",
    name,
    isVisible: true,
  })),
];

export const sponsorTiersOf = (eventId: string): IAdminSponsorTierResponse[] =>
  sponsorTiers
    .filter((tier) => tier.eventId === eventId)
    .map(({ id, name }) => ({ id, name, sponsors: sponsors.filter((s) => s.tierId === id) }));

// ─── FAQs ────────────────────────────────────────────────────────────────────

type IStoredTopic = { eventId: string; id: string; name: string };

const FAQ_SEED: [string, [string, string][]][] = [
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
];

export const faqTopics: IStoredTopic[] = FAQ_SEED.map(([name], i) => ({ eventId: LIVE, id: String(i + 1), name }));

export const faqs: IAdminFaqResponse[] = FAQ_SEED.flatMap(([, items], t) =>
  items.map(([question, answer]) => ({ topicId: String(t + 1), question, answer, isPublished: true })),
).map((faq, i) => ({ id: String(i + 1), ...faq }));

export const faqTopicsOf = (eventId: string): IAdminFaqTopicResponse[] =>
  faqTopics
    .filter((topic) => topic.eventId === eventId)
    .map(({ id, name }) => ({ id, name, items: faqs.filter((f) => f.topicId === id) }));

// ─── Homepage ────────────────────────────────────────────────────────────────

const SECTIONS: Omit<IHomepageSection, "isVisible">[] = [
  { key: "countdown_stats", label: "Countdown and stats", sourceNote: "Counts update automatically from registrations" },
  { key: "top_batches", label: "Top batches", sourceNote: "From Batches" },
  { key: "program", label: "Program", sourceNote: "From Program" },
  { key: "highlights", label: "The night", sourceNote: "Highlights" },
  { key: "latest_news", label: "Latest news", sourceNote: "Latest 3 published announcements" },
  { key: "sponsors", label: "Sponsors", sourceNote: "Logos from Sponsors" },
  { key: "closing_banner", label: "Closing banner", sourceNote: "Register now call to action" },
];

const homepages = new Map<string, IHomepageResponse>([
  [
    LIVE,
    {
      themeTitle: events[0].theme,
      lineAboveTitle: "SPCT GRAND ALUMNI HOMECOMING 2027",
      slogan: "Managlahi man ang dalan, usa’g gigikanan",
      highlightsIntro: "Six things to look forward to when every batch comes home.",
      highlights: [
        { label: "Alumni fellowship", icon: "people" },
        { label: "Grand dinner", icon: "plate" },
        { label: "Entertainment", icon: "microphone" },
        { label: "Recognition", icon: "medal" },
        { label: "Door prizes", icon: "gift" },
        { label: "Batch activities", icon: "pennant" },
      ],
      sections: SECTIONS.map((section) => ({ ...section, isVisible: true })),
      state: "pre_event",
      publishedAt: "2026-10-20T16:40:00+08:00",
      publishedByName: AUTHOR,
    },
  ],
]);

export const homepageOf = (eventId: string): IHomepageResponse =>
  homepages.get(eventId) ?? {
    themeTitle: events.find((e) => e.id === eventId)?.theme ?? "",
    lineAboveTitle: "",
    slogan: "",
    highlightsIntro: "",
    highlights: [],
    sections: SECTIONS.map((section) => ({ ...section, isVisible: true })),
    state: "pre_event",
  };

// ─── Gallery ─────────────────────────────────────────────────────────────────

type IStoredAlbum = { eventId: string; id: string; title: string; isPublished: boolean };
type IStoredPhoto = IGalleryPhotoResponse & { albumId: string };

const galleryAlbums: IStoredAlbum[] = [
  ["Homecoming 2027", true],
  ["Raffle winners", true],
  ["Batch photos", false],
].map(([title, isPublished], i) => ({ eventId: LIVE, id: String(i + 1), title: title as string, isPublished: isPublished as boolean }));

const galleryPhotos: IStoredPhoto[] = (
  [
    ["1", "homecoming-2027/001.jpg", "Raffle"],
    ["1", "homecoming-2027/002.jpg", "Raffle"],
    ["1", "homecoming-2027/003.jpg", "Dinner"],
    ["1", "homecoming-2027/004.jpg", "Recognition"],
    ["1", "homecoming-2027/005.jpg", "Batch 2002"],
    ["1", "homecoming-2027/006.jpg", "Batch 1998"],
    ["1", "homecoming-2027/007.jpg", "Stage"],
    ["1", "homecoming-2027/008.jpg", "Fellowship"],
    ["2", "raffle-winners/009.jpg", "Grand prize winner"],
    ["2", "raffle-winners/010.jpg", "Second draw winner"],
    ["2", "raffle-winners/011.jpg", "Door prize winners"],
  ] as const
).map(([albumId, path, caption], i) => ({ id: String(i + 1), albumId, image: seeded(`gallery/${path}`, caption), caption }));

const albumsOf = (eventId: string): IGalleryAlbumResponse[] =>
  galleryAlbums
    .filter((album) => album.eventId === eventId)
    .map(({ id, title, isPublished }) => ({
      id,
      title,
      isPublished,
      photos: galleryPhotos.filter((p) => p.albumId === id).map((photo) => omit(photo, "albumId")),
    }));

// ─── Uploads ─────────────────────────────────────────────────────────────────

/** Uploaded files, by the path handed back, so a saved path shows its picture. */
const uploads = new Map<string, string>();

export const imageAt = (path?: string): IStoredImage | undefined =>
  path ? { path, url: uploads.get(path) ?? path } : undefined;

// ─── The staff calls ─────────────────────────────────────────────────────────

const notFound = (what: string) => mockError(404, `That ${what} no longer exists.`);

const moveTo = <T extends { id: string }>(list: T[], id: string, next: T) => {
  const index = list.findIndex((row) => row.id === id);
  list[index] = next;
};

export const mockCmsApi = {
  uploadImage: (bucket: IImageBucket, file: File): Promise<string> => {
    const path = `${bucket}/${Date.now()}-${file.name}`;
    uploads.set(path, URL.createObjectURL(file));
    return mockResponse(path);
  },

  announcements: {
    getAll: (eventId: string): Promise<IAdminAnnouncementListResponse> =>
      mockResponse({
        categories: CATEGORIES,
        items: announcements
          .filter((a) => a.eventId === eventId)
          .map(toAnnouncement)
          .sort((a, b) => (b.publishAt ?? b.updatedAt).localeCompare(a.publishAt ?? a.updatedAt)),
      }),

    get: (id: string): Promise<IAdminAnnouncementResponse> => {
      const found = announcements.find((a) => a.id === id);
      return found ? mockResponse(toAnnouncement(found)) : notFound("announcement");
    },

    save: (request: IAnnouncementSaveRequest): Promise<IAdminAnnouncementResponse> => {
      const existing = request.id ? announcements.find((a) => a.id === request.id) : undefined;
      if (request.id && !existing) return notFound("announcement");
      if (!request.title.trim()) return mockError(422, "Give the announcement a title.");

      const publishing = request.status === "published";
      const publishAt = publishing ? (request.publishAt ?? now()) : request.publishAt;
      const slug = existing?.slug ?? uniqueSlug(request.title);
      const saved: IStoredAnnouncement = {
        eventId: request.eventId,
        id: existing?.id ?? nextId(),
        slug,
        title: request.title.trim(),
        summary: request.summary.trim(),
        body: request.body,
        categoryId: request.categoryId,
        status: publishing && Date.parse(publishAt!) > Date.now() ? "scheduled" : request.status,
        publishAt,
        authorName: existing?.authorName ?? AUTHOR,
        cover: imageAt(request.coverPath),
        updatedAt: now(),
      };
      if (existing) moveTo(announcements, existing.id, saved);
      else announcements.push(saved);
      return mockResponse(toAnnouncement(saved));
    },

    remove: (id: string): Promise<null> => {
      const index = announcements.findIndex((a) => a.id === id);
      if (index < 0) return notFound("announcement");
      announcements.splice(index, 1);
      return mockResponse(null);
    },
  },

  program: {
    getAll: (eventId: string): Promise<IAdminProgramItemResponse[]> =>
      mockResponse(programOf(eventId).map((item) => omit(item, "eventId"))),

    save: ({ eventId, id, ...fields }: IProgramItemSaveRequest): Promise<IAdminProgramItemResponse> => {
      if (id && !programItems.some((item) => item.id === id)) return notFound("program item");
      const saved = { eventId, id: id ?? nextId(), ...fields };
      if (id) moveTo(programItems, id, saved);
      else programItems.push(saved);
      return mockResponse(omit(saved, "eventId"));
    },

    setStatus: ({ id, status }: IProgramStatusRequest): Promise<null> => {
      const item = programItems.find((row) => row.id === id);
      if (!item) return notFound("program item");
      item.status = status;
      return mockResponse(null);
    },

    remove: (id: string): Promise<null> => {
      const index = programItems.findIndex((row) => row.id === id);
      if (index < 0) return notFound("program item");
      programItems.splice(index, 1);
      return mockResponse(null);
    },
  },

  sponsors: {
    getAll: (eventId: string): Promise<IAdminSponsorTierResponse[]> => mockResponse(sponsorTiersOf(eventId)),

    save: (request: ISponsorSaveRequest): Promise<IAdminSponsorResponse> => {
      const { id, logoPath, ...fields } = omit(request, "eventId");
      if (id && !sponsors.some((s) => s.id === id)) return notFound("sponsor");
      if (!sponsorTiers.some((tier) => tier.id === fields.tierId)) return notFound("tier");
      const saved: IAdminSponsorResponse = { id: id ?? nextId(), ...fields, logo: imageAt(logoPath) };
      if (id) moveTo(sponsors, id, saved);
      else sponsors.push(saved);
      return mockResponse(saved);
    },

    remove: (id: string): Promise<null> => {
      const index = sponsors.findIndex((s) => s.id === id);
      if (index < 0) return notFound("sponsor");
      sponsors.splice(index, 1);
      return mockResponse(null);
    },

    saveTier: ({ eventId, id, name }: ISponsorTierSaveRequest): Promise<null> => {
      if (!name.trim()) return mockError(422, "Give the tier a name.");
      const tier = id ? sponsorTiers.find((t) => t.id === id) : undefined;
      if (id && !tier) return notFound("tier");
      if (tier) tier.name = name.trim();
      else sponsorTiers.push({ eventId, id: nextId(), name: name.trim() });
      return mockResponse(null);
    },

    moveTier: ({ id, direction }: ISponsorTierMoveRequest): Promise<null> => {
      const index = sponsorTiers.findIndex((t) => t.id === id);
      if (index < 0) return notFound("tier");
      const eventId = sponsorTiers[index].eventId;
      const step = direction === "up" ? -1 : 1;
      let other = index + step;
      while (other >= 0 && other < sponsorTiers.length && sponsorTiers[other].eventId !== eventId) other += step;
      if (other >= 0 && other < sponsorTiers.length) {
        [sponsorTiers[index], sponsorTiers[other]] = [sponsorTiers[other], sponsorTiers[index]];
      }
      return mockResponse(null);
    },

    removeTier: (id: string): Promise<null> => {
      const index = sponsorTiers.findIndex((t) => t.id === id);
      if (index < 0) return notFound("tier");
      if (sponsors.some((s) => s.tierId === id)) return mockError(409, "Move or remove this tier’s sponsors first.");
      sponsorTiers.splice(index, 1);
      return mockResponse(null);
    },
  },

  faqs: {
    getAll: (eventId: string): Promise<IAdminFaqTopicResponse[]> => mockResponse(faqTopicsOf(eventId)),

    save: (request: IFaqSaveRequest): Promise<IAdminFaqResponse> => {
      const { id, ...fields } = omit(request, "eventId");
      if (id && !faqs.some((f) => f.id === id)) return notFound("question");
      if (!faqTopics.some((t) => t.id === fields.topicId)) return notFound("topic");
      const saved = { id: id ?? nextId(), ...fields };
      if (id) moveTo(faqs, id, saved);
      else faqs.push(saved);
      return mockResponse(saved);
    },

    remove: (id: string): Promise<null> => {
      const index = faqs.findIndex((f) => f.id === id);
      if (index < 0) return notFound("question");
      faqs.splice(index, 1);
      return mockResponse(null);
    },

    saveTopic: ({ eventId, id, name }: IFaqTopicSaveRequest): Promise<string> => {
      if (!name.trim()) return mockError(422, "Give the topic a name.");
      const topic = id ? faqTopics.find((t) => t.id === id) : undefined;
      if (id && !topic) return notFound("topic");
      if (topic) {
        topic.name = name.trim();
        return mockResponse(topic.id);
      }
      const created = { eventId, id: nextId(), name: name.trim() };
      faqTopics.push(created);
      return mockResponse(created.id);
    },

    removeTopic: (id: string): Promise<null> => {
      const index = faqTopics.findIndex((t) => t.id === id);
      if (index < 0) return notFound("topic");
      if (faqs.some((f) => f.topicId === id)) return mockError(409, "Move or remove this topic’s questions first.");
      faqTopics.splice(index, 1);
      return mockResponse(null);
    },
  },

  homepage: {
    get: (eventId: string): Promise<IHomepageResponse> => mockResponse(homepageOf(eventId)),

    publish: ({ eventId, sections, ...fields }: IHomepageSaveRequest): Promise<IHomepageResponse> => {
      if (fields.highlights.length > 8) return mockError(422, "The homepage shows at most 8 highlights.");
      const current = homepageOf(eventId);
      const saved: IHomepageResponse = {
        ...current,
        ...fields,
        sections: current.sections.map((section) => ({
          ...section,
          isVisible: sections.find((s) => s.key === section.key)?.isVisible ?? section.isVisible,
        })),
        publishedAt: now(),
        publishedByName: AUTHOR,
      };
      homepages.set(eventId, saved);
      const event = events.find((e) => e.id === eventId);
      if (event) event.theme = saved.themeTitle;
      return mockResponse(saved);
    },
  },

  gallery: {
    getAll: (eventId: string): Promise<IGalleryAlbumResponse[]> => mockResponse(albumsOf(eventId)),

    saveAlbum: ({ eventId, id, title, isPublished }: IGalleryAlbumSaveRequest): Promise<string> => {
      if (!title.trim()) return mockError(422, "Give the album a title.");
      const album = id ? galleryAlbums.find((a) => a.id === id) : undefined;
      if (id && !album) return notFound("album");
      if (album) {
        Object.assign(album, { title: title.trim(), isPublished });
        return mockResponse(album.id);
      }
      const created = { eventId, id: nextId(), title: title.trim(), isPublished };
      galleryAlbums.push(created);
      return mockResponse(created.id);
    },

    removeAlbum: (id: string): Promise<null> => {
      const index = galleryAlbums.findIndex((a) => a.id === id);
      if (index < 0) return notFound("album");
      galleryAlbums.splice(index, 1);
      for (let i = galleryPhotos.length - 1; i >= 0; i -= 1) {
        if (galleryPhotos[i].albumId === id) galleryPhotos.splice(i, 1);
      }
      return mockResponse(null);
    },

    addPhotos: ({ albumId, paths }: IGalleryPhotosAddRequest): Promise<null> => {
      if (!galleryAlbums.some((a) => a.id === albumId)) return notFound("album");
      paths.forEach((path) => galleryPhotos.push({ id: nextId(), albumId, image: imageAt(path)! }));
      return mockResponse(null);
    },

    savePhoto: ({ id, caption }: IGalleryPhotoSaveRequest): Promise<null> => {
      const photo = galleryPhotos.find((p) => p.id === id);
      if (!photo) return notFound("photo");
      photo.caption = caption?.trim() || undefined;
      return mockResponse(null);
    },

    removePhoto: (id: string): Promise<null> => {
      const index = galleryPhotos.findIndex((p) => p.id === id);
      if (index < 0) return notFound("photo");
      galleryPhotos.splice(index, 1);
      return mockResponse(null);
    },
  },
};

function uniqueSlug(title: string) {
  const base = slugify(title);
  let slug = base;
  for (let n = 2; announcements.some((a) => a.slug === slug); n += 1) slug = `${base}-${n}`;
  return slug;
}
