import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { conflict, notFound } from "./errors.ts";

export interface EventRow {
  id: string;
  slug: string;
  title: string;
  venue: string;
  starts_at: string;
  zone: string;
  host_batch: number;
  host_label: string;
  min_batch: number;
  max_batch: number;
  state: "draft" | "live" | "closed" | "archived";
  version: number;
  settings: EventSettings;
}

/** The versioned event switches. A missing switch is off ("missing gates default closed"). */
export interface EventSettings {
  theme?: string;
  slogan?: string;
  admission_centavos?: number;
  classmate_limit?: number;
  require_checkin?: boolean;
  repeat_winners?: boolean;
  /** Online registration. */
  online?: boolean;
  /** Walk-in registration at the desk. */
  walk?: boolean;
  /** Gate check-in. */
  gate?: boolean;
  sales?: boolean;
  draw?: boolean;
  wall?: boolean;
  mail_mode?: string;
  time_unconfirmed?: boolean;
  /** Optional windows (ISO timestamps); outside them the switch counts as off. */
  online_from?: string;
  online_until?: string;
  sales_from?: string;
  sales_until?: string;
  /** Enabled offline payment methods. Missing: cash only. */
  payment_methods?: PaymentMethod[];
  /** "Low stock" when this many or fewer units are free. */
  low_stock?: number;
  consent_version?: string;
}

export type PaymentMethod = "cash" | "gcash" | "bank";
export const PAYMENT_METHODS: PaymentMethod[] = ["cash", "gcash", "bank"];

export const paymentMethods = (event: EventRow): PaymentMethod[] =>
  (event.settings.payment_methods ?? ["cash"]).filter((m) => PAYMENT_METHODS.includes(m));

export const lowStock = (event: EventRow) => event.settings.low_stock ?? 5;

export async function loadEvent({ tx, eventId }: Scope): Promise<EventRow> {
  const row = await one<EventRow>(
    tx,
    `select id, slug, title, venue, starts_at, zone, host_batch, host_label, min_batch, max_batch, state, version, settings
     from spct_private.events where id = $1`,
    [eventId],
  );
  if (!row) throw notFound("That event doesn’t exist.");
  return { ...row, starts_at: new Date(row.starts_at).toISOString() };
}

type Switch = "online" | "walk" | "gate" | "sales" | "draw" | "wall";

/** A switch is on only while the event is live, the switch is true and (for online and sales) inside its window. */
export function isOpen(event: EventRow, key: Switch, now: Date): boolean {
  if (event.state !== "live" || event.settings[key] !== true) return false;
  if (key === "online" || key === "sales") {
    const from = event.settings[`${key}_from`] ? Date.parse(event.settings[`${key}_from`]!) : -Infinity;
    const until = event.settings[`${key}_until`] ? Date.parse(event.settings[`${key}_until`]!) : Infinity;
    if (now.getTime() < from || now.getTime() >= until) return false;
  }
  return true;
}

const CLOSED_MESSAGE: Record<Switch, string> = {
  online: "Online registration isn’t open.",
  walk: "Walk-in registration isn’t open.",
  gate: "Check-in isn’t open.",
  sales: "Merchandise sales aren’t open.",
  draw: "The raffle isn’t open.",
  wall: "The display isn’t open.",
};

export function requireOpen(event: EventRow, key: Switch, now: Date) {
  if (!isOpen(event, key, now)) throw conflict(`${key}_closed`, CLOSED_MESSAGE[key]);
}

export const classmateLimit = (event: EventRow) => event.settings.classmate_limit ?? 10;
