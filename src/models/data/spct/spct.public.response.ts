import type { AttendeeStatus, IPersonName } from "./spct.common.model";
import type { IOrderSummary } from "./spct.merch.response";

export interface IEventHomeResponse {
  slug: string;
  title: string;
  venue: string;
  startsAt: string;
  zone: string;
  /** False while the start time is still to be confirmed: show the date only. */
  timeConfirmed: boolean;
  host: { batch: number; label: string };
  batches: { min: number; max: number };
  theme?: string;
  slogan?: string;
  state: "draft" | "live" | "closed" | "archived";
  open: { registration: boolean; walkIn: boolean; gate: boolean };
  classmateLimit: number;
  consentVersion: string;
  admissionCentavos: 0;
}

export interface IBatchTotal {
  batch: number;
  registered: number;
  present: number;
}

export interface IRegistrationResponse {
  reference: string;
  attendees: number;
  passes: number;
  /** People waiting for a duplicate check; their passes come once the committee clears them. */
  review: number;
  admissionCentavos: 0;
  /** The code emailed to the contact; verify it to see the passes. */
  challengeId: string;
}

export interface IMyAttendee {
  id: string;
  name: string;
  batch: number;
  organizer: boolean;
  status: AttendeeStatus;
  hasPass: boolean;
  arrivedAt?: string;
}

export interface IMyRegistrationResponse {
  reference: string;
  contact: { name: IPersonName; batch: number; email?: string; phone?: string; updates: boolean };
  registeredAt: string;
  attendees: IMyAttendee[];
  classmateLimit: number;
  classmatesLeft: number;
  /** Every merchandise order for someone in the group (a cancelled attendee's stay on file). */
  orders: IOrderSummary[];
}

export interface IPassResponse {
  /** The QR content. Show it as a QR code; never log it. */
  token: string;
  name: string;
  batch: number;
  reference?: string;
}
