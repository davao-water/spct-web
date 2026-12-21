import { useDeferredValue, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { ICampaignListRequest } from "../../models/data/spct/spct.comm.request";
import type { CampaignStatus, ICampaignRow } from "../../models/data/spct/spct.comm.response";
import { commComposePath } from "../../routes/common/main.route";
import { useCampaigns } from "../data/spct/spct.comm.hook";
import { useStaffAccess } from "./staff.access.hook";
import { CAMPAIGN_PILL, CAMPAIGN_STATUSES } from "../../components/spct/communications/comm.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";

/** Messages: every draft, scheduled, sending, sent and cancelled message, filtered by `?status=`. */
export const useCommMessagesHook = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { can } = useStaffAccess();
  const asked = params.get("status") as CampaignStatus | null;
  const status = asked && CAMPAIGN_STATUSES.includes(asked) ? asked : undefined;
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50 | 100>(20);
  const [opened, setOpened] = useState<ICampaignRow>();

  const request: ICampaignListRequest = { page, pageSize, ...(status ? { status } : {}), ...(q ? { q } : {}) };
  const list = useCampaigns(request, can("communication"));
  const counts = list.data?.counts;
  const all = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;

  const setStatus = (s: CampaignStatus | "all") => {
    setParams(s === "all" ? {} : { status: s }, { replace: true });
    setPage(1);
  };

  return {
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The messages didn't load.") : undefined,
    refetch: () => void list.refetch(),
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 1 : p);
      setPageSize(size as 10 | 20 | 50 | 100);
    },
    status: (status ?? "all") as CampaignStatus | "all",
    statusOptions: [
      { value: "all" as const, label: all === undefined ? "All messages" : `All messages (${all})` },
      ...CAMPAIGN_STATUSES.map((s) => ({ value: s, label: counts ? `${CAMPAIGN_PILL[s].label} (${counts[s] ?? 0})` : CAMPAIGN_PILL[s].label })),
    ],
    setStatus,
    search,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    isFiltered: !!search.trim() || !!status,
    clear: () => {
      setSearch("");
      setStatus("all");
    },
    compose: () => navigate(commComposePath),
    opened,
    open: (row: ICampaignRow) => setOpened(row),
    close: () => setOpened(undefined),
  };
};
