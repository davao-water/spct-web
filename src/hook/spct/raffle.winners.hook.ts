import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router";
import type { IAwardListRequest } from "../../models/data/spct/spct.eventday.request";
import type { AwardStatus, IAward } from "../../models/data/spct/spct.eventday.response";
import { useRaffleDeskStore, type IAwardDialog } from "../../store/data/spct/raffle.desk.store";
import { useAwards } from "../data/spct/spct.eventday.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";

export const AWARD_FILTERS: Array<{ value: AwardStatus; label: string }> = [
  { value: "unclaimed", label: "Unclaimed" },
  { value: "claimed", label: "Claimed" },
  { value: "redrawn", label: "Redrawn" },
];

const asStatus = (v: string | null): AwardStatus | undefined => AWARD_FILTERS.find((f) => f.value === v)?.value;

/** Raffle · Winners & claiming: every award, newest first, with claim and redraw. */
export const useRaffleWinnersHook = () => {
  const { can } = useStaffAccess();
  const [params, setParams] = useSearchParams();
  const status = asStatus(params.get("status"));
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50 | 100>(20);
  const openAward = useRaffleDeskStore((s) => s.openAward);

  const request: IAwardListRequest = { page, pageSize, ...(q ? { q } : {}), ...(status ? { status } : {}) };
  const awards = useAwards(request, can("raffle"));

  return {
    isFirstLoad: awards.isPending,
    isFetching: awards.isFetching,
    error: awards.error ? spctErrorMessage(awards.error, "The winners didn't load.") : undefined,
    refetch: () => void awards.refetch(),
    rows: awards.data?.items ?? [],
    total: awards.data?.total ?? 0,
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
    status,
    setStatus: (v: AwardStatus | undefined) => {
      setPage(1);
      setParams(v ? { status: v } : {}, { replace: true });
    },
    isFiltered: !!(search.trim() || status),
    clear: () => {
      setSearch("");
      setPage(1);
      setParams({}, { replace: true });
    },
    canAct: can("raffle"),
    open: (a: IAward, dialog?: IAwardDialog) => openAward(a, dialog),
  };
};
