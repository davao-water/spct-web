import { describe, expect, it } from "vitest";
import type { IPublicSiteResponse } from "../../models/data/public/site.response";
import { buildHomecomingView } from "./homecoming.hook";

const site = (patch: Partial<IPublicSiteResponse> = {}): IPublicSiteResponse => ({
  eventId: "e1",
  title: "SPCT 74th Grand Alumni Homecoming",
  theme: "Indak Mindanao",
  motto: "Managlahi man ang dalan, usa’g gigikanan",
  pillars: [],
  startsAt: "2027-05-16",
  venue: "Saint Peter’s College of Toril",
  venueArea: "Toril, Davao City",
  address: "McArthur Highway, Crossing Bayabas, Toril, Davao City",
  registrationClosesAt: "2027-04-30T23:59:00+08:00",
  contactEmail: "alumni@spctalumni.org",
  types: [],
  payTo: [],
  stats: { registered: 0, batches: 0, guests: 0 },
  topBatches: [],
  program: [
    { time: "3:00 PM", title: "Registration and check-in", place: "Gym" },
    { time: "9:00 PM", title: "Grand raffle", place: "Main stage" },
  ],
  sponsors: [],
  batches: [],
  ...patch,
});

const value = (view: ReturnType<typeof buildHomecomingView>, key: string) =>
  view.details.find((d) => d.key === key)?.value;

describe("buildHomecomingView", () => {
  it("shows the date, and takes the start time from the program while the event has none", () => {
    const view = buildHomecomingView(site());
    expect(value(view, "date")).toBe("Sun, 16 May 2027");
    expect(value(view, "time")).toBe("From 3:00 PM");
    expect(value(view, "registerBy")).toBe("30 Apr 2027");
  });

  it("says the time isn't announced when there is no time anywhere", () => {
    expect(value(buildHomecomingView(site({ program: [] })), "time")).toBe("To be announced");
  });

  it("names the raffle's time in the reminders", () => {
    expect(buildHomecomingView(site()).reminders[2]).toBe("Stay until 9:00 PM for the grand raffle.");
    expect(buildHomecomingView(site({ program: [] })).reminders[2]).toBe("Stay for the grand raffle.");
  });

  it("searches Maps for the venue and its address", () => {
    const { venue } = buildHomecomingView(site());
    expect(venue.street).toBe("McArthur Highway");
    expect(decodeURIComponent(venue.mapUrl)).toContain("Saint Peter’s College of Toril, McArthur Highway");
  });
});
