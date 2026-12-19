import { useState } from "react";
import type { TablePaginationConfig } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import { useSearchParams } from "react-router";
import type { IOrderListRequest, OrderStatusFilter } from "../../models/data/spct/spct.merch.request";
import type { IOrderRow } from "../../models/data/spct/spct.merch.response";
import { useMerchDeskStore } from "../../store/data/spct/merch.desk.store";
import { useOrders } from "../data/spct/spct.merch.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useStaffAccess } from "./staff.access.hook";
import { batchOptions } from "../../utils/spct.format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";

type ISort = NonNullable<IOrderListRequest["sort"]>;
const SORTABLE: ISort[] = ["created", "number", "total", "name", "batch"];

export const ORDER_FILTERS: { value: OrderStatusFilter; label: string }[] = [
  { value: "unpaid", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "unclaimed", label: "Paid · nothing handed over" },
  { value: "ready", label: "Ready for pickup" },
  { value: "partial", label: "Partially claimed" },
  { value: "claimed", label: "Claimed" },
  { value: "cancelled", label: "Cancelled" },
];

/** The releasing desk works on paid orders only. */
export const RELEASE_FILTERS: { value: OrderStatusFilter; label: string }[] = [
  { value: "ready", label: "Ready for pickup" },
  { value: "partial", label: "Partially claimed" },
  { value: "claimed", label: "Claimed" },
  { value: "unclaimed", label: "Nothing handed over yet" },
];

/**
 * One page of orders with search, batch, status, sort and paging — the Orders tab and
 * the Releasing tab (which keeps to paid orders). `?filter=` from a metric card sets the status.
 */
export const useOrderListHook = (opts: { allowed: OrderStatusFilter[]; fallback?: OrderStatusFilter }) => {
  const { can } = useStaffAccess();
  const [params] = useSearchParams();
  const fromLink = params.get("filter") as OrderStatusFilter | null;
  const openOrder = useMerchDeskStore((s) => s.openOrder);
  const [searchInput, setSearchInput] = useState("");
  const q = useDebouncedValue(searchInput.trim());
  const [batch, setBatch] = useState<number>();
  const [status, setStatus] = useState<OrderStatusFilter | undefined>(
    fromLink && opts.allowed.includes(fromLink) ? fromLink : undefined,
  );
  const [sort, setSort] = useState<ISort>("created");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<IOrderListRequest["pageSize"]>(20);

  const [lastQuery, setLastQuery] = useState(q);
  if (lastQuery !== q) {
    setLastQuery(q);
    setPage(1);
  }

  const request: IOrderListRequest = {
    page,
    pageSize,
    q: q || undefined,
    batch,
    status: status ?? opts.fallback,
    sort,
    direction,
  };
  const list = useOrders(request, can("orders"));
  const isFiltered = !!(q || batch || status);

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<IOrderRow> | SorterResult<IOrderRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const key = s?.columnKey as ISort | undefined;
    if (key && SORTABLE.includes(key) && s.order) {
      setSort(key);
      setDirection(s.order === "descend" ? "desc" : "asc");
    } else {
      setSort("created");
      setDirection("desc");
    }
    const size = (pagination.pageSize ?? 20) as IOrderListRequest["pageSize"];
    setPage(size !== pageSize ? 1 : (pagination.current ?? 1));
    setPageSize(size);
  };

  return {
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    isFirstLoad: list.isPending && list.fetchStatus !== "idle",
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The orders didn't load.") : undefined,
    refetch: () => void list.refetch(),
    searchInput,
    setSearchInput,
    batch,
    setBatch: (v?: number) => {
      setBatch(v);
      setPage(1);
    },
    batchOptions,
    status,
    setStatus: (v?: OrderStatusFilter) => {
      setStatus(v);
      setPage(1);
    },
    isFiltered,
    clearFilters: () => {
      setSearchInput("");
      setBatch(undefined);
      setStatus(undefined);
      setPage(1);
    },
    sortOrder: (key: ISort) => (sort === key ? (direction === "asc" ? "ascend" : "descend") : null) as "ascend" | "descend" | null,
    onTableChange,
    open: openOrder,
  };
};
