import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";

export interface IPaymentQueueRequest {
  eventId: number;
  method?: PaymentMethodEnum;
}

export type IPaymentDecision = "approve" | "reject";

export interface IPaymentReviewRequest {
  proofId: number;
  decision: IPaymentDecision;
  /** Required when rejecting; sent to the registrant. */
  note?: string;
}
