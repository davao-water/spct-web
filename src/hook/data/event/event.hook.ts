import { useQuery } from "@tanstack/react-query";
import EventServices from "../../../services/data/event/event.services";
import type { IEventResponse } from "../../../models/data/event/event.response";

export const eventsQueryKey = ["events"];

/** Every homecoming event, for the header's event selector. */
export const useEvents = () =>
  useQuery<IEventResponse[]>({
    queryKey: eventsQueryKey,
    queryFn: () => EventServices.getAll(),
    staleTime: 5 * 60_000,
  });
