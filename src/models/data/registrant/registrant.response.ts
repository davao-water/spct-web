import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { RegistrantStatusEnum } from "../../../enums/registrant.status.enum";

/** One row of the registrants table. */
export interface IRegistrantListItemResponse {
  id: number;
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
  proofId?: number;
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
