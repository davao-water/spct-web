import { keepPreviousData, useQuery } from "@tanstack/react-query";
import RegistrantServices from "../../../services/data/registrant/registrant.services";
import type { IRegistrantListRequest } from "../../../models/data/registrant/registrant.request";
import type {
  IBatchResponse,
  IRegistrantListResponse,
} from "../../../models/data/registrant/registrant.response";

export const registrantsQueryKey = ["registrants"];

/**
 * A page of registrants. Keyed by its filters, so each is cached on its own;
 * the previous rows stay on screen while the next page loads. Waits for an
 * event to be chosen (`request` is null until then).
 */
export const useRegistrants = (request: IRegistrantListRequest | null) =>
  useQuery<IRegistrantListResponse>({
    queryKey: [...registrantsQueryKey, "list", request],
    queryFn: () => RegistrantServices.getAll(request as IRegistrantListRequest),
    enabled: request != null,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

/** Every batch with registrants, newest first, for the batch filter. */
export const useBatches = (eventId: number | null) =>
  useQuery<IBatchResponse[]>({
    queryKey: [...registrantsQueryKey, "batches", eventId],
    queryFn: () => RegistrantServices.getBatches({ eventId: eventId as number }),
    enabled: eventId != null,
    staleTime: 5 * 60_000,
  });
