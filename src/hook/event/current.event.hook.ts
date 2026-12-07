import { useEvents } from "../data/event/event.hook";
import { useEventStore } from "../../store/data/event/event.store";

/**
 * The event the admin screens are scoped to. Until someone picks one in the
 * header, it is the live event, or else the first listed.
 */
export const useCurrentEventHook = () => {
  const events = useEvents();
  const selectedEventId = useEventStore((state) => state.selectedEventId);
  const setSelectedEventId = useEventStore((state) => state.setSelectedEventId);

  const list = events.data ?? [];
  const event =
    list.find((e) => e.id === selectedEventId) ??
    list.find((e) => e.status === "live") ??
    list[0];

  return {
    events: list,
    event,
    eventId: event?.id ?? null,
    isLoading: events.isLoading,
    selectEvent: setSelectedEventId,
  };
};
