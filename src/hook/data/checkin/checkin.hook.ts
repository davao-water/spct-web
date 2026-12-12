import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  IAttendanceListRequest,
  ICheckInAttendeeRequest,
  ICheckInRequest,
  ICheckInUndoRequest,
  IGatesRequest,
} from "../../../models/data/checkin/checkin.request";
import CheckInServices from "../../../services/data/checkin/checkin.services";
import { dashboardQueryKey } from "../dashboard/dashboard.hook";
import { eventsQueryKey } from "../event/event.hook";
import { registrantsQueryKey } from "../registrant/registrant.hook";
import { raffleQueryKey } from "../raffle/raffle.hook";

export const checkInQueryKey = ["check-in"];

/** The monitor is watched during the event; it refreshes itself this often. */
const MONITOR_REFRESH_MS = 15_000;

export const useCheckInMonitor = (eventId?: string | null) =>
  useQuery({
    queryKey: [...checkInQueryKey, "monitor", eventId],
    queryFn: () => CheckInServices.getMonitor(eventId!),
    enabled: eventId != null,
    refetchInterval: MONITOR_REFRESH_MS,
  });

export const useAttendance = (request: IAttendanceListRequest | null) =>
  useQuery({
    queryKey: [...checkInQueryKey, "attendance", request],
    queryFn: () => CheckInServices.getAttendance(request!),
    enabled: request != null,
    placeholderData: keepPreviousData,
  });

export const useCheckInLookup = (eventId: string | null | undefined, query: string) =>
  useQuery({
    queryKey: [...checkInQueryKey, "lookup", eventId, query],
    queryFn: () => CheckInServices.lookup({ eventId: eventId!, query }),
    enabled: eventId != null && query.length >= 2,
    placeholderData: keepPreviousData,
  });

export const useCheckInAttendee = (request: ICheckInAttendeeRequest | null) =>
  useQuery({
    queryKey: [...checkInQueryKey, "attendee", request],
    queryFn: () => CheckInServices.getAttendee(request!),
    enabled: request != null,
  });

/**
 * A check-in changes the monitor, attendance, the dashboard's check-in card,
 * the registrants' statuses and the raffle's pool.
 */
const useCheckInMutation = <TRequest, TResponse>(mutationFn: (request: TRequest) => Promise<TResponse>) => {
  const queryClient = useQueryClient();
  return useMutation<TResponse, unknown, TRequest>({
    mutationFn,
    onSuccess: () =>
      [checkInQueryKey, dashboardQueryKey, registrantsQueryKey, raffleQueryKey].forEach((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
  });
};

export const useCheckIn = () => useCheckInMutation((request: ICheckInRequest) => CheckInServices.checkIn(request));

export const useUndoCheckIn = () => useCheckInMutation((request: ICheckInUndoRequest) => CheckInServices.undo(request));

export const useSetGates = () => {
  const queryClient = useQueryClient();
  return useMutation<null, unknown, IGatesRequest>({
    mutationFn: (request) => CheckInServices.setGates(request),
    onSuccess: () =>
      [checkInQueryKey, eventsQueryKey].forEach((queryKey) => queryClient.invalidateQueries({ queryKey })),
  });
};
