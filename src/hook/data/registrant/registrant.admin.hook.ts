import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  IPaymentRecordRequest,
  IPaymentRefundRequest,
  IPaymentRowsRequest,
  IPaymentWaiveRequest,
} from "../../../models/data/payment/payment.request";
import type {
  IBatchStatsRequest,
  IGuestRowsRequest,
  IGuestSaveRequest,
  IRegistrantNoteRequest,
  IRegistrantRowsRequest,
  IRegistrantSaveRequest,
  IRegistrantStatusRequest,
} from "../../../models/data/registrant/registrant.request";
import RegistrantAdminServices from "../../../services/data/registrant/registrant.admin.services";
import { dashboardQueryKey } from "../dashboard/dashboard.hook";
import { paymentsQueryKey } from "../payment/payment.hook";
import { siteQueryKey } from "../public/public.hook";
import { registrantsQueryKey } from "./registrant.hook";

const registrantKey = (area: string) => [...registrantsQueryKey, area];

/** The cache entry a registrant's record lives under; mutations that return it fill it straight away. */
export const registrantDetailKey = (id?: string) => [...registrantKey("detail"), id];

/**
 * A registrant or payment change. Every list that shows registrants or
 * payments (this section, the dashboard, the payment queue and the menu's
 * count, the public site's figures) may be out of date after one, so all are
 * refreshed; a returned record also replaces the cached one.
 */
const useRegistrantMutation = <TRequest, TResponse>(mutationFn: (request: TRequest) => Promise<TResponse>) => {
  const queryClient = useQueryClient();
  return useMutation<TResponse, unknown, TRequest>({
    mutationFn,
    onSuccess: (response) => {
      if (response && typeof response === "object" && "activity" in response && "id" in response) {
        queryClient.setQueryData(registrantDetailKey(String(response.id)), response);
      }
      [registrantsQueryKey, paymentsQueryKey, dashboardQueryKey, siteQueryKey].forEach((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      );
    },
  });
};

// ─── Registrants ─────────────────────────────────────────────────────────────

/** A page of All registrants; the previous page stays on screen while the next loads. */
export const useRegistrantRows = (request: IRegistrantRowsRequest | null) =>
  useQuery({
    queryKey: [...registrantKey("rows"), request],
    queryFn: () => RegistrantAdminServices.registrants.getRows(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useRegistrantDetail = (id?: string) =>
  useQuery({
    queryKey: registrantDetailKey(id),
    queryFn: () => RegistrantAdminServices.registrants.get(id!),
    enabled: id != null,
  });

export const useRegistrationTypes = (eventId: string | null) =>
  useQuery({
    queryKey: [...registrantKey("types"), eventId],
    queryFn: () => RegistrantAdminServices.registrants.getTypes(eventId!),
    enabled: eventId != null,
    staleTime: 5 * 60_000,
  });

export const useBatchStats = (request: IBatchStatsRequest | null) =>
  useQuery({
    queryKey: [...registrantKey("batch-stats"), request],
    queryFn: () => RegistrantAdminServices.registrants.getBatchStats(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useSaveRegistrant = () =>
  useRegistrantMutation((request: IRegistrantSaveRequest) => RegistrantAdminServices.registrants.save(request));

export const useSetRegistrationStatus = () =>
  useRegistrantMutation((request: IRegistrantStatusRequest) => RegistrantAdminServices.registrants.setStatus(request));

export const useDeleteRegistrant = () =>
  useRegistrantMutation((id: string) => RegistrantAdminServices.registrants.remove(id));

export const useAddRegistrantNote = () =>
  useRegistrantMutation((request: IRegistrantNoteRequest) => RegistrantAdminServices.registrants.addNote(request));

// ─── Guests ──────────────────────────────────────────────────────────────────

export const useGuestRows = (request: IGuestRowsRequest | null) =>
  useQuery({
    queryKey: [...registrantKey("guests"), request],
    queryFn: () => RegistrantAdminServices.guests.getRows(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useSaveGuest = () =>
  useRegistrantMutation((request: IGuestSaveRequest) => RegistrantAdminServices.guests.save(request));

export const useDeleteGuest = () => useRegistrantMutation((id: string) => RegistrantAdminServices.guests.remove(id));

// ─── Payments ────────────────────────────────────────────────────────────────

export const usePaymentRows = (request: IPaymentRowsRequest | null) =>
  useQuery({
    queryKey: [...paymentsQueryKey, "rows", request],
    queryFn: () => RegistrantAdminServices.payments.getRows(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useRecordPayment = () =>
  useRegistrantMutation((request: IPaymentRecordRequest) => RegistrantAdminServices.payments.record(request));

export const useWaivePayment = () =>
  useRegistrantMutation((request: IPaymentWaiveRequest) => RegistrantAdminServices.payments.waive(request));

export const useRefundPayment = () =>
  useRegistrantMutation((request: IPaymentRefundRequest) => RegistrantAdminServices.payments.refund(request));
