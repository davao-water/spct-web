import { useEffect, useState } from "react";
import type { IAttendanceStatusFilter } from "../../models/data/checkin/checkin.request";
import { formatCount, formatPercent } from "../../utils/format.utils";
import { useAttendance } from "../data/checkin/checkin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { useCheckInActionHook } from "./checkin.action.hook";

const SEARCH_DELAY_MS = 350;
const PAGE_SIZE = 20;
/** The "By batch" card lists the batches turning up best. */
const TOP_BATCHES = 6;

export const ATTENDANCE_STATUSES: { value: IAttendanceStatusFilter; label: string }[] = [
  { value: "checked_in", label: "Checked in" },
  { value: "not_checked_in", label: "Not checked in" },
  { value: "all", label: "All" },
];

/** Check-In Station · Attendance: who is in, filtered, with check-in and undo per row. */
export const useAttendanceHook = () => {
  const { eventId } = useCurrentEventHook();
  const action = useCheckInActionHook();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatusState] = useState<IAttendanceStatusFilter>("checked_in");
  const [gate, setGateState] = useState<string | undefined>();
  const [batch, setBatchState] = useState<number | undefined>();
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const list = useAttendance(
    eventId == null
      ? null
      : { eventId, search: search || undefined, status, gate, batch, page, pageSize: PAGE_SIZE },
  );
  const data = list.data;

  // Filters reset the page so the list never opens past its end.
  const filter = <T,>(set: (value: T) => void) => (value: T) => {
    set(value);
    setPage(1);
  };

  const byBatch = [...(data?.batches ?? [])]
    .filter((b) => b.registered > 0)
    .sort((a, b) => b.checkedIn / b.registered - a.checkedIn / a.registered || b.registered - a.registered)
    .slice(0, TOP_BATCHES)
    .map((b) => ({ ...b, percent: formatPercent(b.checkedIn, b.registered, 0) }));

  const total = data?.total ?? 0;
  const from = total ? (page - 1) * PAGE_SIZE + 1 : 0;

  return {
    subtitle: data
      ? `${formatCount(data.alumni.checkedIn)} of ${formatCount(data.alumni.expected)} alumni checked in · ${formatPercent(data.alumni.checkedIn, data.alumni.expected, 0)}`
      : "",
    rows: data?.items ?? [],
    isLoading: list.isLoading,
    isFetching: list.isFetching,
    error: list.error,
    refetch: list.refetch,
    searchInput,
    setSearchInput,
    status,
    setStatus: filter(setStatusState),
    gate,
    setGate: filter(setGateState),
    gates: data?.gates ?? [],
    batch,
    setBatch: filter(setBatchState),
    batches: [...(data?.batches ?? [])].sort((a, b) => b.batch - a.batch).map((b) => b.batch),
    byBatch,
    page,
    setPage,
    pageSize: PAGE_SIZE,
    total,
    range: total ? `Showing ${formatCount(from)}–${formatCount(Math.min(page * PAGE_SIZE, total))} of ${formatCount(total)}` : "",
    action,
  };
};
