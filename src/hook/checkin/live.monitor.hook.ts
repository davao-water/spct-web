import { useEffect, useState } from "react";
import { message } from "antd";
import type { ICheckInAttendeeResponse } from "../../models/data/checkin/checkin.response";
import { formatCount, formatLongDate, formatPercent } from "../../utils/format.utils";
import { useCheckInLookup, useCheckInMonitor, useSetGates } from "../data/checkin/checkin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { showCmsError } from "../cms/cms.common.hook";
import { useCheckInActionHook } from "./checkin.action.hook";

/** How long typing pauses before searching. */
const SEARCH_DELAY_MS = 300;

const STATUS_LINE: Record<string, string> = { live: "Live", upcoming: "Upcoming", closed: "Closed" };

/** Found by reference number or pass code: the name and batch don't hold what was typed. */
const foundByCode = (person: ICheckInAttendeeResponse, query: string) => {
  const q = query.trim().toLowerCase();
  return !person.fullName.toLowerCase().includes(q) && !String(person.batch).includes(q);
};

/**
 * Check-In Station · Live monitor: the headline counts, devices, latest and
 * exceptional check-ins, the gates switch, and the staff desk's own
 * search-and-check-in.
 */
export const useLiveMonitorHook = () => {
  const { event, eventId } = useCurrentEventHook();
  const monitor = useCheckInMonitor(eventId);
  const setGates = useSetGates();
  const action = useCheckInActionHook();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const lookup = useCheckInLookup(eventId, search);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const data = monitor.data;
  const offline = data?.devices.filter((d) => d.status === "offline") ?? [];
  const results = search.length >= 2 ? (lookup.data ?? []) : [];

  const openResult = (person: ICheckInAttendeeResponse) => action.open(person.registrantId, foundByCode(person, search));

  /** Enter on a code that finds exactly one registration opens it straight away. */
  const submitSearch = () => {
    const query = searchInput.trim();
    if (query !== search) setSearch(query);
    if (results.length === 1 && query === search) openResult(results[0]);
  };

  const toggleGates = (open: boolean) => {
    if (!eventId) return;
    setGates.mutate(
      { eventId, open },
      {
        onSuccess: () => message.success(open ? "Gates open. Check-ins are accepted." : "Gates closed."),
        onError: showCmsError,
      },
    );
  };

  return {
    subtitle: event
      ? `${STATUS_LINE[event.status] ?? ""} · ${formatLongDate(event.startsAt)}`
      : "",
    data,
    isLoading: monitor.isLoading,
    error: monitor.error,
    refetch: monitor.refetch,
    attendance: data ? formatPercent(data.alumni.checkedIn, data.alumni.expected, 0) : "",
    waitingToSync: data?.devices.reduce((n, d) => n + d.unsynced, 0) ?? 0,
    offlineLine: offline.length
      ? `on ${formatCount(offline.length)} offline ${offline.length === 1 ? "device" : "devices"}`
      : "all devices synced",
    gatesOpen: data?.gatesOpen ?? event?.gatesOpen ?? false,
    toggleGates,
    isTogglingGates: setGates.isPending,
    searchInput,
    setSearchInput,
    submitSearch,
    results,
    isSearching: lookup.isFetching,
    hasSearched: search.length >= 2 && lookup.isFetched,
    openResult,
    action,
  };
};
