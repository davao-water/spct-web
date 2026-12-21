import type { ISpctResult } from "./spct.common.model";
import type { PaymentMethod } from "./spct.merch.request";

export type EventState = "draft" | "live" | "closed" | "archived";

/** The event's own record. Batch range, host batch and zone are read-only here. */
export interface ISettingsEvent {
  title: string;
  venue: string;
  /** The start as an instant (ISO). */
  startsAt: string;
  zone: string;
  state: EventState;
  hostBatch: number;
  hostLabel: string;
  minBatch: number;
  maxBatch: number;
  /** The states this event may move to next. */
  nextStates: EventState[];
}

/** The versioned switches and limits. Windows are ISO instants or null (no limit). */
export interface ISettingsValues {
  online: boolean;
  walk: boolean;
  gate: boolean;
  sales: boolean;
  draw: boolean;
  wall: boolean;
  require_checkin: boolean;
  repeat_winners: boolean;
  time_unconfirmed: boolean;
  online_from: string | null;
  online_until: string | null;
  sales_from: string | null;
  sales_until: string | null;
  payment_methods: PaymentMethod[];
  low_stock: number;
  classmate_limit: number;
  consent_version: string | null;
  slogan: string | null;
  theme: string | null;
}

export interface IEventSettings {
  event: ISettingsEvent;
  settings: ISettingsValues;
}

/** GET and PATCH /settings: the settings with the version a change must name. */
export interface ISettingsResult extends ISpctResult<IEventSettings> {
  id: string;
  version: number;
}
