import type {
  IPaymentQueueRequest,
  IPaymentReviewRequest,
} from "../../../models/data/payment/payment.request";
import type { IPaymentQueueResponse } from "../../../models/data/payment/payment.response";
import type { IRegistrantListItemResponse } from "../../../models/data/registrant/registrant.response";
import { isSupabaseConfigured } from "../../../utils/supabase.utils";
import { mockApi } from "../../mock/mock.db";
import { supabaseAdminApi } from "../../supabase/supabase.admin";

/**
 * Payment proofs waiting for review: admin_payment_queue (with links to the
 * private receipts) and admin_review_payment, or the mock without Supabase.
 */
const PaymentServices = {
  getQueue: (request: IPaymentQueueRequest): Promise<IPaymentQueueResponse> =>
    isSupabaseConfigured ? supabaseAdminApi.payments.getQueue(request) : mockApi.payments.getQueue(request),

  review: (request: IPaymentReviewRequest): Promise<IRegistrantListItemResponse> =>
    isSupabaseConfigured ? supabaseAdminApi.payments.review(request) : mockApi.payments.review(request),
};

export default PaymentServices;
