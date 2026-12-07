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
  id: number;
  registrantId: number;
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
