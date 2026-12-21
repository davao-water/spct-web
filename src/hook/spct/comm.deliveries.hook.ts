import { useDeferredValue, useState } from "react";
import { useSearchParams } from "react-router";
import type { IDeliveryListRequest } from "../../models/data/spct/spct.comm.request";
import { useCampaigns, useDeliveries } from "../data/spct/spct.comm.hook";
import { useStaffAccess } from "./staff.access.hook";
import { DELIVERY_PILL, DELIVERY_STATUSES } from "../../components/spct/communications/comm.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { formatPht } from "../../utils/spct.merch.utils";

/**
 * Delivery log: one row per person per approved message, newest first. Addresses come masked from
 * the server unless the viewer may see contact details; they are shown as sent.
 */
export const useCommDeliveriesHook = () => {
  const [params, setParams] = useSearchParams();
  const { can } = useStaffAccess();
  const allowed = can("communication");
  const campaign = params.get("campaign") ?? undefined;
  const [status, setStatusState] = useState<string>();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<10 | 20 | 50 | 100>(20);

  const request: IDeliveryListRequest = { page, pageSize, ...(campaign ? { campaign } : {}), ...(status ? { status } : {}), ...(q ? { q } : {}) };
  const list = useDeliveries(request, allowed);
  // Drafts have no copies, so only approved messages are worth filtering by.
  const campaigns = useCampaigns({ page: 1, pageSize: 100 }, allowed);
  const campaignOptions = (campaigns.data?.items ?? [])
    .filter((c) => c.status !== "draft")
    .map((c) => ({ value: c.id, label: `${c.subject} · ${formatPht(c.sendAt ?? c.createdAt)}` }));
  if (campaign && !campaignOptions.some((o) => o.value === campaign)) campaignOptions.unshift({ value: campaign, label: "This message" });

  return {
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The delivery log didn't load.") : undefined,
    refetch: () => void list.refetch(),
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 1 : p);
      setPageSize(size as 10 | 20 | 50 | 100);
    },
    campaign,
    campaignOptions,
    setCampaign: (id: string | undefined) => {
      setParams(id ? { campaign: id } : {}, { replace: true });
      setPage(1);
    },
    status,
    statusOptions: DELIVERY_STATUSES.map((s) => ({ value: s, label: DELIVERY_PILL[s].label })),
    setStatus: (s: string | undefined) => {
      setStatusState(s);
      setPage(1);
    },
    search,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    isFiltered: !!search.trim() || !!status || !!campaign,
    clear: () => {
      setSearch("");
      setStatusState(undefined);
      setParams({}, { replace: true });
      setPage(1);
    },
  };
};
