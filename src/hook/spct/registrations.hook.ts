import { useState } from "react";
import type { TablePaginationConfig } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import { useToken } from "../../App";
import type { IAttendeeListRequest } from "../../models/data/spct/spct.staff.request";
import type { IAttendeeRow } from "../../models/data/spct/spct.staff.response";
import { useAttendees } from "../data/spct/spct.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useStaffAccess } from "./staff.access.hook";
import { batchOptions } from "../../utils/spct.format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

type ISort = NonNullable<IAttendeeListRequest["sort"]>;
type IStatusFilter = NonNullable<IAttendeeListRequest["status"]>;

const SORTABLE: ISort[] = ["name", "batch", "registered", "status"];

export const STATUS_FILTERS: { value: IStatusFilter; label: string }[] = [
  { value: "active", label: "Active" },
  { value: "review", label: "Waiting for review" },
  { value: "cancelled", label: "Cancelled" },
];

/** Registrations · All: search, filter, sort and page through everyone registered. */
export const useRegistrationsHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const [searchInput, setSearchInput] = useState("");
  const q = useDebouncedValue(searchInput.trim());
  const [batch, setBatch] = useState<number>();
  const [status, setStatus] = useState<IStatusFilter>();
  const [sort, setSort] = useState<ISort>("registered");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<IAttendeeListRequest["pageSize"]>(20);
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);

  // A new search or filter starts again from the first page.
  const [lastQuery, setLastQuery] = useState(q);
  if (lastQuery !== q) {
    setLastQuery(q);
    setPage(1);
  }

  const request: IAttendeeListRequest = { page, pageSize, q: q || undefined, batch, status, sort, direction };
  const list = useAttendees(request);
  const rows = list.data?.items ?? [];
  const isFiltered = !!(q || batch || status);

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<IAttendeeRow> | SorterResult<IAttendeeRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const key = s?.columnKey as ISort | undefined;
    if (key && SORTABLE.includes(key) && s.order) {
      setSort(key);
      setDirection(s.order === "descend" ? "desc" : "asc");
    } else {
      setSort("registered");
      setDirection("desc");
    }
    const size = (pagination.pageSize ?? 20) as IAttendeeListRequest["pageSize"];
    setPage(size !== pageSize ? 1 : (pagination.current ?? 1));
    setPageSize(size);
  };

  return {
    themeVars: themeTokenVars(token),
    rows,
    total: list.data?.total ?? 0,
    page,
    pageSize,
    // The first load shows skeleton rows; later pages keep the old rows under a spinner.
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The registrations didn't load.") : undefined,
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
    setStatus: (v?: IStatusFilter) => {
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
    sortOrder: (key: ISort) => (sort === key ? (direction === "asc" ? "ascend" : "descend") : null) as
      | "ascend"
      | "descend"
      | null,
    onTableChange,
    openId,
    open: (id: string) => setOpenId(id),
    close: () => setOpenId(undefined),
    canAdd: can("edit"),
    adding,
    openAdd: () => setAdding(true),
    closeAdd: () => setAdding(false),
  };
};
