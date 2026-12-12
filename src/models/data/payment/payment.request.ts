import type { PaymentMethodEnum } from "../../../enums/payment.method.enum";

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
