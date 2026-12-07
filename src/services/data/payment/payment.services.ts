import type {
  IPaymentQueueRequest,
  IPaymentReviewRequest,
} from "../../../models/data/payment/payment.request";
import type { IPaymentQueueResponse } from "../../../models/data/payment/payment.response";
import type { IRegistrantListItemResponse } from "../../../models/data/registrant/registrant.response";
import { mockApi } from "../../mock/mock.db";

/**
 * Payment proofs waiting for review. Mocked until the API exists; the real
 * calls will be `requests.get("events/{eventId}/payments/queue", { params })`
 * and `requests.post("payments/{proofId}/review", body)`, each returning
 * `res.data`.
 */
const PaymentServices = {
  getQueue: (request: IPaymentQueueRequest): Promise<IPaymentQueueResponse> =>
    mockApi.payments.getQueue(request),

  review: (request: IPaymentReviewRequest): Promise<IRegistrantListItemResponse> =>
    mockApi.payments.review(request),
};

export default PaymentServices;
