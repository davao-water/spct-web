export type IEventStatus = "upcoming" | "live" | "closed";

/** One homecoming event; the header's event selector lists these. */
export interface IEventResponse {
  id: number;
  name: string;
  theme: string;
  /** ISO date-time the program starts. */
  startsAt: string;
  venue: string;
  status: IEventStatus;
  gatesOpen: boolean;
  capacity: number;
}
