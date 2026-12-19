import { useState } from "react";
import { message } from "antd";
import type { TablePaginationConfig } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import { useSearchParams } from "react-router";
import { useToken } from "../../App";
import type { IStockListRequest } from "../../models/data/spct/spct.merch.request";
import type { IStockRow } from "../../models/data/spct/spct.merch.response";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useStaffProducts, useStock } from "../data/spct/spct.merch.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { isStale, merchErrorMessage } from "../../utils/spct.merch.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

type ISort = NonNullable<IStockListRequest["sort"]>;
type IStatus = NonNullable<IStockListRequest["status"]>;
const SORTABLE: ISort[] = ["product", "available", "onHand", "reserved"];

export const STOCK_FILTERS: { value: IStatus; label: string }[] = [
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
  { value: "available", label: "Available" },
  { value: "mismatch", label: "Needs check" },
];

export interface IAdjustForm {
  delta: number;
  reason: string;
}

/** Merchandise · Inventory: on hand, reserved, released and free per size, and counted adjustments. */
export const useMerchInventoryHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const [params] = useSearchParams();
  const fromLink = params.get("filter") as IStatus | null;
  const [searchInput, setSearchInput] = useState("");
  const q = useDebouncedValue(searchInput.trim());
  const [status, setStatus] = useState<IStatus | undefined>(STOCK_FILTERS.some((f) => f.value === fromLink) ? fromLink! : undefined);
  const [sort, setSort] = useState<ISort>("product");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<IStockListRequest["pageSize"]>(50);
  const [adjusting, setAdjusting] = useState<IStockRow>();
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [lastQuery, setLastQuery] = useState(q);
  if (lastQuery !== q) {
    setLastQuery(q);
    setPage(1);
  }

  const list = useStock({ page, pageSize, q: q || undefined, status, sort, direction }, can("stock", "orders"));
  const products = useStaffProducts(can("stock", "orders"));
  const send = useWriteKey();
  const adjust = useStaffMutation((v: { skuId: string; version: number; delta: number; reason: string }) =>
    send(v, (key) => SpctMerchServices.adjustStock(v.skuId, { delta: v.delta, reason: v.reason }, v.version, key)),
  );

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<IStockRow> | SorterResult<IStockRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const key = s?.columnKey as ISort | undefined;
    if (key && SORTABLE.includes(key) && s.order) {
      setSort(key);
      setDirection(s.order === "descend" ? "desc" : "asc");
    } else {
      setSort("product");
      setDirection("asc");
    }
    const size = (pagination.pageSize ?? 50) as IStockListRequest["pageSize"];
    setPage(size !== pageSize ? 1 : (pagination.current ?? 1));
    setPageSize(size);
  };

  const close = () => {
    setAdjusting(undefined);
    setFormError(undefined);
    setFieldErrors({});
  };

  return {
    themeVars: themeTokenVars(token),
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    isFirstLoad: list.isPending && list.fetchStatus !== "idle",
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The inventory didn't load.") : undefined,
    refetch: () => void list.refetch(),
    lowThreshold: products.data?.lowStock,
    searchInput,
    setSearchInput,
    status,
    setStatus: (v?: IStatus) => {
      setStatus(v);
      setPage(1);
    },
    isFiltered: !!(q || status),
    clearFilters: () => {
      setSearchInput("");
      setStatus(undefined);
      setPage(1);
    },
    sortOrder: (key: ISort) => (sort === key ? (direction === "asc" ? "ascend" : "descend") : null) as "ascend" | "descend" | null,
    onTableChange,
    canAdjust: can("stock"),
    adjusting,
    openAdjust: (row: IStockRow) => setAdjusting(row),
    close,
    formError,
    fieldErrors,
    isSaving: adjust.isPending,
    save: (v: IAdjustForm) => {
      if (!adjusting) return;
      setFormError(undefined);
      setFieldErrors({});
      const row = adjusting;
      adjust.mutate(
        { skuId: row.id, version: row.version, delta: v.delta, reason: v.reason.trim() },
        {
          onSuccess: (r) => {
            close();
            void message.success(`${row.label}: ${r.data.onHand} on hand, ${r.data.available} available.`);
          },
          onError: (error) => {
            if (isStale(error)) {
              // The counts the operator saw are out of date: show the current ones before any new adjustment.
              close();
              void list.refetch();
              void message.warning(`Someone else changed ${row.label} first. The list has been reloaded — check it and adjust again.`);
              return;
            }
            setFieldErrors(spctFieldErrors(error));
            setFormError(merchErrorMessage(error, "Couldn't adjust the stock."));
          },
        },
      );
    },
  };
};
