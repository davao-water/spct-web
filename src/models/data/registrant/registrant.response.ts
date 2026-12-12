import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { RegistrantStatusEnum } from "../../../enums/registrant.status.enum";
import type { IPaymentRecordResponse } from "../payment/payment.response";

/** One row of the registrants table. */
export interface IRegistrantListItemResponse {
  id: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  type: string;
  method: PaymentMethodEnum;
  amount: number;
  status: RegistrantStatusEnum;
  /** ISO time of the last change. */
  updatedAt: string;
  /** Set once checked in. */
  gate?: string;
  /** Why a payment was rejected. */
  note?: string;
  /** Set while a payment proof waits for review. */
  proofId?: string;
}

export interface IRegistrantListResponse {
  items: IRegistrantListItemResponse[];
  /** Rows matching every filter but the page. */
  total: number;
  page: number;
  pageSize: number;
  /** Per-status counts for the status filter, ignoring the status filter itself. */
  counts: { all: number } & Record<RegistrantStatusEnum, number>;
}

export interface IBatchResponse {
  batch: number;
  registrants: number;
}

// ─── Registrants section (all registrants, detail, guests, batches) ─────────

/** The registration itself: confirmed once paid (or by staff), or cancelled. */
export type IRegistrationStatus = "pending" | "confirmed" | "cancelled";

/** Where the money stands, separately from the registration. */
export type IPaymentStatus =
  | "unpaid"
  | "cash_pending"
  | "waived"
  | "pending_verification"
  | "verified"
  | "rejected"
  | "refund_pending"
  | "refunded";

export type IGuestRelationship = "spouse_partner" | "child" | "sibling" | "parent" | "friend" | "other";

export type IMeal = "regular" | "vegetarian" | "no_pork";

export type IDepartment = "elementary" | "high_school" | "senior_high" | "college";

/** One row of All registrants. */
export interface IRegistrantRowResponse {
  id: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  typeName: string;
  guests: number;
  registrationStatus: IRegistrationStatus;
  paymentStatus: IPaymentStatus;
  checkedInAt?: string;
  createdAt: string;
  /** A payment report waiting for review. */
  proofId?: string;
}

export interface IRegistrantRowsResponse {
  items: IRegistrantRowResponse[];
  /** Rows matching every filter but the page. */
  total: number;
  page: number;
  pageSize: number;
  /** For the whole event, whatever the filters: `all` leaves out cancelled. */
  counts: { all: number; pending: number; confirmed: number; cancelled: number };
  /** Groups of registrations that may be the same person. */
  duplicates: { email: number; mobile: number; nameBatch: number };
}

/** A registration type as the staff forms offer it. */
export interface IRegistrantTypeOptionResponse {
  id: string;
  name: string;
  fee: number;
  maxGuests: number;
  guestFee: number;
  available: boolean;
}

export interface IGuestResponse {
  id: string;
  registrantId: string;
  fullName: string;
  relationship: IGuestRelationship;
  meal: IMeal;
  mobile?: string;
  raffleEligible: boolean;
  checkedInAt?: string;
}

/** A guest on the Guests page, with who brought them. */
export interface IGuestRowResponse extends IGuestResponse {
  registrantName: string;
  referenceNo: string;
  batch: number;
}

export interface IGuestRowsResponse {
  items: IGuestRowResponse[];
  total: number;
  page: number;
  pageSize: number;
  /** For the whole event, whatever the filters. */
  summary: {
    guests: number;
    registrations: number;
    vegetarian: number;
    noPork: number;
    byType: { typeName: string; guests: number; maxGuests: number; guestFee: number }[];
  };
}

export interface IBatchStatResponse {
  batch: number;
  registered: number;
  confirmed: number;
  guests: number;
}

export interface IBatchStatsResponse {
  /** Most registered first. */
  items: IBatchStatResponse[];
  activeBatches: number;
  /** Alumni who let their name show on the public batch page. */
  namesShown: number;
}

/**
 * One line of a registrant's history. `action` is an audit key
 * ("verified_payment", "guest_added"…), or "registered", "payment_submitted"
 * and "note" for what isn't a staff action.
 */
export interface IRegistrantActivityResponse {
  id: string;
  action: string;
  /** Staff name, or "registrant". */
  by?: string;
  at: string;
  details?: string;
}

export interface IRegistrantDetailResponse {
  id: string;
  eventId: string;
  referenceNo: string;
  fullName: string;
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
  section?: string;
  showOnBatch: boolean;
  typeId: string;
  typeName: string;
  shirtSize?: string;
  meal?: IMeal;
  accessibility?: string;
  instructions?: string;
  totalAmount: number;
  /** Sum of verified payments. */
  amountPaid: number;
  registrationStatus: IRegistrationStatus;
  paymentStatus: IPaymentStatus;
  raffleEligible: boolean;
  checkIn?: { at: string; gate: string };
  createdAt: string;
  updatedAt: string;
  guests: IGuestResponse[];
  /** Newest first. */
  payments: IPaymentRecordResponse[];
  /** A payment report waiting for review. */
  proofId?: string;
  /** Newest first. */
  activity: IRegistrantActivityResponse[];
}
