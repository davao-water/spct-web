import { describe, expect, it } from "vitest";
import { mockAnnouncementsApi } from "./mock.announcements";
import { mockCmsApi } from "./mock.cms";
import { mockPagesApi } from "./mock.pages";

// The staff CMS and the public pages share one store: what staff change is
// what the public site shows.
describe("mock CMS", () => {
  it("publishes a new announcement to the public list, and schedules a future one", async () => {
    const live = await mockCmsApi.announcements.save({
      eventId: "1",
      title: "Shuttle from Toril plaza",
      summary: "Free rides every 30 minutes.",
      body: "Board at the plaza.",
      status: "published",
    });
    expect(live.status).toBe("published");
    expect(live.slug).toBe("shuttle-from-toril-plaza");

    const later = await mockCmsApi.announcements.save({
      eventId: "1",
      title: "Shuttle from Toril plaza",
      summary: "",
      body: "",
      status: "published",
      publishAt: "2099-01-01T00:00:00Z",
    });
    expect(later.status).toBe("scheduled");
    expect(later.slug).toBe("shuttle-from-toril-plaza-2");

    const list = await mockAnnouncementsApi.getAnnouncements();
    expect(list.items[0].slug).toBe("shuttle-from-toril-plaza");
    expect(list.items.some((a) => a.slug === later.slug)).toBe(false);
  });

  it("shows live program statuses on the public program", async () => {
    const [first] = await mockCmsApi.program.getAll("1");
    await mockCmsApi.program.setStatus({ id: first.id, status: "happening_now" });
    const program = await mockPagesApi.getProgram();
    expect(program.items.find((i) => i.id === first.id)).toMatchObject({ status: "now", time: "3:00 PM" });
  });

  it("hides a sponsor and refuses to delete a tier that still has sponsors", async () => {
    const [gold] = await mockCmsApi.sponsors.getAll("1");
    const [sponsor] = gold.sponsors;
    await mockCmsApi.sponsors.save({ ...sponsor, eventId: "1", isVisible: false });
    const tiers = await mockPagesApi.getSponsors();
    expect(tiers[0].sponsors.some((s) => s.id === sponsor.id)).toBe(false);

    await expect(mockCmsApi.sponsors.removeTier(gold.id)).rejects.toMatchObject({ status: 409 });
  });

  it("keeps unpublished questions off the public FAQs", async () => {
    const [topic] = await mockCmsApi.faqs.getAll("1");
    const draft = await mockCmsApi.faqs.save({
      eventId: "1",
      topicId: topic.id,
      question: "Can I bring my dog?",
      answer: "Not this year.",
      isPublished: false,
    });
    const faqs = await mockPagesApi.getFaqs();
    expect(faqs.flatMap((t) => t.items).some((f) => f.id === draft.id)).toBe(false);
  });

  it("caps homepage highlights at eight", async () => {
    const homepage = await mockCmsApi.homepage.get("1");
    const request = {
      eventId: "1",
      ...homepage,
      highlights: Array.from({ length: 9 }, () => ({ label: "x", icon: "star" as const })),
    };
    await expect(mockCmsApi.homepage.publish(request)).rejects.toMatchObject({ status: 422 });
  });
});
