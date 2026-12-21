import type { PaymentMethod } from "./spct.merch.request";
import type { EventState } from "./spct.settings.response";

/** The event's own fields that may change. `startsAt` is ISO with its offset. */
export interface ISettingsEventPatch {
  title?: string;
  venue?: string;
  startsAt?: string;
  hostLabel?: string;
  state?: EventState;
}

/** Any subset of the settings. Windows and the free-text settings take null to clear them. */
export interface ISettingsValuesPatch {
  online?: boolean;
  walk?: boolean;
  gate?: boolean;
  sales?: boolean;
  draw?: boolean;
  wall?: boolean;
  require_checkin?: boolean;
  repeat_winners?: boolean;
  time_unconfirmed?: boolean;
  online_from?: string | null;
  online_until?: string | null;
  sales_from?: string | null;
  sales_until?: string | null;
  payment_methods?: PaymentMethod[];
  low_stock?: number;
  classmate_limit?: number;
  consent_version?: string | null;
  slogan?: string | null;
  theme?: string | null;
}

/** PATCH /settings: only the keys sent change. */
export interface ISettingsPatchRequest {
  event?: ISettingsEventPatch;
  settings?: ISettingsValuesPatch;
}
