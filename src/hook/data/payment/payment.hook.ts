import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import PaymentServices from "../../../services/data/payment/payment.services";
import type {
  IPaymentQueueRequest,
  IPaymentReviewRequest,
} from "../../../models/data/payment/payment.request";
import type { IPaymentQueueResponse } from "../../../models/data/payment/payment.response";
import type { IRegistrantListItemResponse } from "../../../models/data/registrant/registrant.response";
import { dashboardQueryKey } from "../dashboard/dashboard.hook";
import { registrantsQueryKey } from "../registrant/registrant.hook";

export const paymentsQueryKey = ["payments"];

/**
 * Proofs waiting for review, oldest first. The unfiltered queue also feeds the
 * menu's count. Waits for an event to be chosen (`request` is null until then).
 */
export const usePaymentQueue = (request: IPaymentQueueRequest | null) =>
  useQuery<IPaymentQueueResponse>({
    queryKey: [...paymentsQueryKey, "queue", request],
    queryFn: () => PaymentServices.getQueue(request as IPaymentQueueRequest),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

/**
 * Approves or rejects a proof. A decision changes the queue, the registrant's
 * row and the dashboard's figures, so all three are refreshed.
 */
export const useReviewPayment = () => {
  const queryClient = useQueryClient();

  return useMutation<IRegistrantListItemResponse, unknown, IPaymentReviewRequest>({
    mutationFn: (request) => PaymentServices.review(request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: paymentsQueryKey });
      queryClient.invalidateQueries({ queryKey: registrantsQueryKey });
      queryClient.invalidateQueries({ queryKey: dashboardQueryKey });
    },
  });
};
