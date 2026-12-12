import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";

/** One line of the receipt-versus-record comparison. */
export interface IPaymentCheckResponse {
  field: string;
  onReceipt: string;
  ourRecord: string;
  ok: boolean;
}

/** An uploaded payment proof waiting for a staff decision. */
export interface IPaymentProofResponse {
  id: string;
  registrantId: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  type: string;
  method: PaymentMethodEnum;
  amountPaid: number;
  amountExpected: number;
  /** The transaction reference printed on the receipt. */
  reference: string;
  paidOn: string;
  account: string;
  fileName: string;
  /** The receipt image; absent until uploads are wired up. */
  imageUrl?: string;
  uploadedAt: string;
  checks: IPaymentCheckResponse[];
  /** A problem staff should read before approving. */
  warning?: string;
}

export interface IPaymentQueueResponse {
  /** Oldest first. */
  items: IPaymentProofResponse[];
  /** Waiting proofs per method, and in all. */
  counts: { all: number } & Partial<Record<PaymentMethodEnum, number>>;
}

/** A payment record's own state; the registrant's also has unpaid, cash_pending and waived. */
export type IPaymentRecordStatus = "pending_verification" | "verified" | "rejected" | "refund_pending" | "refunded";

/** One payment submission or office record, as All payments and a registrant's Payment tab show it. */
export interface IPaymentRecordResponse {
  id: string;
  registrantId: string;
  referenceNo: string;
  fullName: string;
  batch: number;
  method: PaymentMethodEnum;
  amountExpected: number;
  amountPaid: number;
  reference?: string;
  /** YYYY-MM-DD. */
  paidOn?: string;
  status: IPaymentRecordStatus;
  submittedAt: string;
  hasProof: boolean;
  fileName?: string;
  /** A short-lived link to the private receipt; only on a registrant's record. */
  proofUrl?: string;
  /** Staff who recorded it at the office; empty when the registrant sent it. */
  loggedBy?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface IPaymentRowsResponse {
  /** Newest first. */
  items: IPaymentRecordResponse[];
  total: number;
  page: number;
  pageSize: number;
  /** For the whole event, whatever the filters. */
  counts: { all: number } & Record<IPaymentRecordStatus, number>;
}
