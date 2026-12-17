import type { IPersonName } from "./spct.common.model";

export interface IAttendeeListRequest {
  page: number;
  pageSize: 10 | 20 | 50 | 100;
  q?: string;
  batch?: number;
  status?: "active" | "review" | "cancelled";
  sort?: "name" | "batch" | "registered" | "status";
  direction?: "asc" | "desc";
}

/** Exactly one of token (a scanned QR) or attendeeId (picked after checking ID). */
export type ICheckInRequest = { stationId: string } & ({ token: string; attendeeId?: never } | { attendeeId: string; token?: never });

export interface IWalkInRequest {
  name: IPersonName;
  batch: number;
  consentVersion: string;
  email?: string;
  phone?: string;
  stationId: string;
  checkIn: boolean;
}

export interface IResolveDuplicateRequest {
  decision: "distinct";
  reason: string;
}
