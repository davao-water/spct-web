import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";
import type { IPaymentRecordStatus } from "./payment.response";

export interface IPaymentQueueRequest {
  eventId: string;
  method?: PaymentMethodEnum;
}

export type IPaymentDecision = "approve" | "reject";

export interface IPaymentReviewRequest {
  proofId: string;
  decision: IPaymentDecision;
  /** Required when rejecting; sent to the registrant. */
  note?: string;
}

export interface IPaymentRowsRequest {
  eventId: string;
  status?: IPaymentRecordStatus;
  method?: PaymentMethodEnum;
  /** Name, registration no. or payment reference. */
  search?: string;
  page: number;
  pageSize: number;
}

/** A payment taken at the office (cash, or a transfer staff checked themselves): recorded as verified. */
export interface IPaymentRecordRequest {
  registrantId: string;
  method: PaymentMethodEnum;
  amount: number;
  reference?: string;
  /** YYYY-MM-DD; today when left out. */
  paidOn?: string;
  /** For the audit log. */
  note?: string;
}

export interface IPaymentWaiveRequest {
  registrantId: string;
  reason: string;
}

/** Marks a verified payment as owed back, or (`completed`) as paid back. */
export interface IPaymentRefundRequest {
  paymentId: string;
  completed: boolean;
  reason?: string;
}
