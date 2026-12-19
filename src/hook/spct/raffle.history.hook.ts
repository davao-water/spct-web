import { useDeferredValue, useState } from "react";
import type { IDrawListRequest } from "../../models/data/spct/spct.eventday.request";
import { useRaffleDeskStore } from "../../store/data/spct/raffle.desk.store";
import { useDraws } from "../data/spct/spct.eventday.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";

/** Raffle · Draw history: every round, newest first; each opens its stored details. */
export const useRaffleHistoryHook = () => {
  const { can } = useStaffAccess();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50 | 100>(20);
  const openRound = useRaffleDeskStore((s) => s.openRound);

  const request: IDrawListRequest = { page, pageSize, ...(q ? { q } : {}) };
  const draws = useDraws(request, can("raffle"));

  return {
    isFirstLoad: draws.isPending,
    isFetching: draws.isFetching,
    error: draws.error ? spctErrorMessage(draws.error, "The draw history didn't load.") : undefined,
    refetch: () => void draws.refetch(),
    rows: draws.data?.items ?? [],
    total: draws.data?.total ?? 0,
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
    isFiltered: !!search.trim(),
    clear: () => {
      setSearch("");
      setPage(1);
    },
    open: (id: string) => openRound(id),
  };
};
