import type { RegistrationSource } from "./spct.common.model";
import type {
  AwardStatus, DisplayScene, IncidentPriority, IncidentStatus, OperationKind, PrizeCategory, PrizeStatus, StationStatus,
} from "./spct.eventday.response";

/** Optional filters for who may win; they apply to future draws and redraws only. */
export interface IDrawFilter {
  batch?: number;
  source?: RegistrationSource;
}

export interface IPrizeListRequest {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: PrizeStatus;
  sort?: "name" | "qty" | "category" | "sponsor";
  direction?: "asc" | "desc";
}

export interface IPrizeCreateRequest {
  name: string;
  sponsor: string;
  category: PrizeCategory;
  qty: number;
  hidden?: boolean;
}

export type IPrizeUpdateRequest = Partial<IPrizeCreateRequest>;

export interface IDrawRequest extends IDrawFilter {
  prizeId: string;
  /** 1 to 5 winners. */
  count: number;
}

export interface IRedrawRequest extends IDrawFilter {
  reason: string;
}

export interface IDrawListRequest {
  page?: number;
  pageSize?: number;
  q?: string;
  prizeId?: string;
}

export interface IAwardListRequest {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: AwardStatus;
  batch?: number;
  sort?: "drawn" | "name" | "batch" | "prize";
  direction?: "asc" | "desc";
}

export interface IDisplayUpdateRequest {
  scene?: DisplayScene;
  hold?: boolean;
  cycle?: boolean;
  seconds?: 5 | 10 | 15 | 20 | 30 | 60;
  program?: string;
  upNext?: string;
  notice?: string;
  shareNames?: boolean;
  drawId?: string | null;
}

export interface IPairingRequest {
  label: string;
  /** How long the screen stays paired: 1 to 24 hours, 12 by default. */
  hours?: number;
}

export interface IOperationListRequest {
  page?: number;
  pageSize?: number;
  kind?: OperationKind;
  /** "open" = incidents not yet resolved; otherwise an exact status. */
  status?: string;
  q?: string;
}

export type IOperationCreateRequest =
  | { kind: "incident"; title: string; stationId?: string | null; ownerLabel: string; priority?: IncidentPriority; status?: IncidentStatus; note: string }
  | { kind: "handover"; ownerLabel: string; note: string }
  | { kind: "check"; check: string }
  /** Send the station's version as If-Match. */
  | { kind: "station_update"; stationId: string; status: StationStatus; ownerLabel: string; note?: string };

/** An incident edit (a note is required on every save) or a check's status. */
export type IOperationUpdateRequest =
  | { title?: string; stationId?: string | null; ownerLabel?: string; priority?: IncidentPriority; status?: IncidentStatus; note: string }
  | { status: "Open" | "Done" };
