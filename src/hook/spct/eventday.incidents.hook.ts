import { useDeferredValue, useState } from "react";
import type { IOperationListRequest } from "../../models/data/spct/spct.eventday.request";
import { useEventDayDeskStore } from "../../store/data/spct/eventday.desk.store";
import { useOperations } from "../data/spct/spct.eventday.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";

export type IIncidentFilter = "all" | "open" | "resolved";

export const INCIDENT_FILTERS: Array<{ value: IIncidentFilter; label: string }> = [
  { value: "all", label: "All incidents" },
  { value: "open", label: "Open (not resolved)" },
  { value: "resolved", label: "Resolved" },
];

/** Event day · Incidents: the register, newest first, searchable and filtered by resolution. */
export const useEventDayIncidentsHook = () => {
  const { can } = useStaffAccess();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [filter, setFilter] = useState<IIncidentFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50 | 100>(20);
  const openIncident = useEventDayDeskStore((s) => s.openIncident);

  const request: IOperationListRequest = {
    kind: "incident",
    page,
    pageSize,
    ...(q ? { q } : {}),
    ...(filter === "open" ? { status: "open" } : filter === "resolved" ? { status: "Resolved" } : {}),
  };
  const list = useOperations(request, can("operations"));

  return {
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The incident register didn't load.") : undefined,
    refetch: () => void list.refetch(),
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 1 : p);
      setPageSize(size as 10 | 20 | 50 | 100);
    },
    search,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    filter,
    setFilter: (v: IIncidentFilter) => {
      setFilter(v);
      setPage(1);
    },
    isFiltered: !!search.trim() || filter !== "all",
    clear: () => {
      setSearch("");
      setFilter("all");
      setPage(1);
    },
    canLog: can("operations"),
    logIncident: () => openIncident("new"),
    open: (id: string) => openIncident(id),
  };
};
