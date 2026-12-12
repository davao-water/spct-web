/** Where an item stands; staff set it live on event day. */
export type IProgramStatus = "upcoming" | "now" | "done" | "cancelled";

export interface IProgramEntryResponse {
  id: string;
  /** As shown: "5:00 PM". */
  time: string;
  title: string;
  place: string;
  status: IProgramStatus;
  description?: string;
  speaker?: string;
}

/** The event-day timeline, cancelled items included (they show struck out). */
export interface IProgramResponse {
  /** ISO time, or a bare date while the time isn't announced. */
  startsAt: string;
  venue: string;
  items: IProgramEntryResponse[];
}
