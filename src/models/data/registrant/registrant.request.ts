import type { RegistrantStatusEnum } from "../../../enums/registrant.status.enum";
import type {
  IDepartment,
  IGuestRelationship,
  IMeal,
  IPaymentStatus,
  IRegistrationStatus,
} from "./registrant.response";

/** Query for the registrants table. Omitted filters match everything. */
export interface IRegistrantListRequest {
  eventId: string;
  status?: RegistrantStatusEnum;
  search?: string;
  batches?: number[];
  page: number;
  pageSize: number;
}

export interface IBatchListRequest {
  eventId: string;
}

/** All registrants. Omitted filters match everything. */
export interface IRegistrantRowsRequest {
  eventId: string;
  /** Name, registration no., email or mobile. */
  search?: string;
  registration?: IRegistrationStatus;
  payment?: IPaymentStatus;
  batch?: number;
  typeId?: string;
  /** Only registrations flagged as possible duplicates. */
  duplicatesOnly?: boolean;
  page: number;
  pageSize: number;
}

export interface IGuestInput {
  fullName: string;
  relationship: IGuestRelationship;
  meal: IMeal;
  mobile?: string;
}

/** Adds a registrant at the office (no `id`) or edits one. */
export interface IRegistrantSaveRequest {
  eventId: string;
  id?: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  nickname?: string;
  email: string;
  mobile?: string;
  city?: string;
  country?: string;
  batch: number;
  department?: IDepartment;
  program?: string;
  studentNo?: string;
  typeId: string;
  shirtSize?: string;
  meal?: IMeal;
  accessibility?: string;
  instructions?: string;
  showOnBatch: boolean;
  /** Adding only; guests are managed one by one afterwards. */
  guests?: IGuestInput[];
  /** Adding only: a first staff note. */
  note?: string;
}

/** Confirm, cancel, or put a cancelled registration back to pending. */
export interface IRegistrantStatusRequest {
  id: string;
  status: IRegistrationStatus;
  reason?: string;
}

export interface IRegistrantNoteRequest {
  registrantId: string;
  note: string;
}

export interface IGuestRowsRequest {
  eventId: string;
  search?: string;
  relationship?: IGuestRelationship;
  meal?: IMeal;
  batch?: number;
  page: number;
  pageSize: number;
}

export interface IGuestSaveRequest extends IGuestInput {
  /** Leave out to add a guest to `registrantId`. */
  id?: string;
  registrantId: string;
  raffleEligible: boolean;
}

export interface IBatchStatsRequest {
  eventId: string;
  department?: IDepartment;
}
