import type { RegistrantStatusEnum } from "../../../enums/registrant.status.enum";

/** Query for the registrants table. Omitted filters match everything. */
export interface IRegistrantListRequest {
  eventId: number;
  status?: RegistrantStatusEnum;
  search?: string;
  batches?: number[];
  page: number;
  pageSize: number;
}

export interface IBatchListRequest {
  eventId: number;
}
