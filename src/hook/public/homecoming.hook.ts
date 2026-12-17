import { useMemo } from "react";
import dayjs from "dayjs";
import type { IPublicSiteResponse } from "../../models/data/public/site.response";
import { formatShortDate, hasClockTime } from "../../utils/format.utils";
import { useSite } from "../data/public/public.hook";

export type IDetailKey = "date" | "time" | "venue" | "registerBy";

export interface IHomecomingDetail {
  key: IDetailKey;
  label: string;
  value: string;
}

export interface IHomecomingView {
  /** The handwritten title: the event's theme. */
  theme: string;
  motto: string;
  details: IHomecomingDetail[];
  venue: { name: string; address: string; street: string; mapUrl: string };
  reminders: string[];
  contactEmail: string;
}

/** The time the night starts: the event's own, else the program's first item. */
const timeLabel = (site: IPublicSiteResponse) => {
  if (hasClockTime(site.startsAt)) return `From ${dayjs(site.startsAt).format("h:mm A")}`;
  if (site.program[0]) return `From ${site.program[0].time}`;
  return "To be announced";
};

/** No map link is stored yet, so search Maps for the venue and its address. */
const mapsSearchUrl = (venue: string, address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([venue, address].filter(Boolean).join(", "))}`;

/** What to remember on the night; the raffle line uses the program’s raffle time. */
export const eveningReminders = (program: { title: string; time: string }[]) => {
  const raffle = program.find((item) => /raffle/i.test(item.title));
  return [
    "Bring your QR pass, on your phone or printed.",
    "Admission is free. Everyone attending has their own QR pass.",
    raffle ? `Stay until ${raffle.time} for the grand raffle.` : "Stay for the grand raffle.",
  ];
};

export const buildHomecomingView = (site: IPublicSiteResponse): IHomecomingView => {
  const address = site.address || site.venueArea;
  return {
    theme: site.theme || "Welcome home",
    motto: site.motto,
    details: [
      { key: "date", label: "Date", value: dayjs(site.startsAt).format("ddd, D MMM YYYY") },
      { key: "time", label: "Time", value: timeLabel(site) },
      { key: "venue", label: "Venue", value: site.venue },
      { key: "registerBy", label: "Register by", value: formatShortDate(site.registrationClosesAt) },
    ],
    venue: {
      name: site.venue,
      address,
      // The road the map's chip names: the address up to its first comma.
      street: address.split(",")[0].trim(),
      mapUrl: mapsSearchUrl(site.venue, address),
    },
    reminders: eveningReminders(site.program),
    contactEmail: site.contactEmail,
  };
};

/** The Homecoming page: the theme, when and where, getting there, and who to ask. */
export const useHomecomingPage = () => {
  const { data: site, isLoading } = useSite();
  const view = useMemo(() => (site ? buildHomecomingView(site) : undefined), [site]);
  return { view, isLoading };
};
