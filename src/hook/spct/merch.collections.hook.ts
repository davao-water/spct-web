import { useState } from "react";
import { message } from "antd";
import type { TablePaginationConfig } from "antd";
import type { SorterResult } from "antd/es/table/interface";
import { useToken } from "../../App";
import type { ICollectionListRequest } from "../../models/data/spct/spct.merch.request";
import type { ICollectionRow } from "../../models/data/spct/spct.merch.response";
import { SpctMerchServices } from "../../services/data/spct/spct.merch.services";
import { useMerchDeskStore } from "../../store/data/spct/merch.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useCollections, useCollectionsSummary, useStaffProducts } from "../data/spct/spct.merch.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCentavos } from "../../utils/format.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { METHOD_LABEL, manilaDay, merchErrorMessage, parsePesos } from "../../utils/spct.merch.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

type ISort = NonNullable<ICollectionListRequest["sort"]>;
type IStatus = NonNullable<ICollectionListRequest["status"]>;
const SORTABLE: ISort[] = ["paid", "amount", "method", "number"];

export const COLLECTION_FILTERS: { value: IStatus; label: string }[] = [
  { value: "active", label: "Not reversed" },
  { value: "reversed", label: "Reversed" },
  { value: "cash", label: METHOD_LABEL.cash },
  { value: "gcash", label: METHOD_LABEL.gcash },
  { value: "bank", label: METHOD_LABEL.bank },
];

export interface ICountForm {
  /** Pesos as typed. */
  counted: string;
  note?: string;
}

/**
 * Merchandise · Collections: one Manila business day reconciled per cashier (expected physical
 * cash, the latest count and its variance) above the payment register. A cashier with `own`
 * sees only money they received; `all` sees every cashier and can count another's drawer.
 */
export const useMerchCollectionsHook = () => {
  const { token } = useToken();
  const { profile, can } = useStaffAccess();
  const canAll = can("all");
  const canMoney = can("own", "all");
  const openOrder = useMerchDeskStore((s) => s.openOrder);

  // ─── Daily reconciliation ──────────────────────────────────────────────────
  const [day, setDay] = useState(manilaDay());
  const [cashierId, setCashierId] = useState<string>();
  const summary = useCollectionsSummary(day, cashierId, canMoney);
  const products = useStaffProducts(can("orders", "stock"));
  const s = summary.data;
  const cashiers = s?.cashiers ?? [];

  // ─── Count cash ────────────────────────────────────────────────────────────
  const [counting, setCounting] = useState<{ cashierId?: string; name: string; expected?: number }>();
  const [countError, setCountError] = useState<string>();
  const [countFields, setCountFields] = useState<Record<string, string>>({});
  const sendCount = useWriteKey();
  const count = useStaffMutation((v: { day: string; counted: number; note?: string; cashierId?: string }) =>
    sendCount(v, (key) => SpctMerchServices.recordCashCount(v, key)),
  );

  // ─── Payment register ──────────────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState("");
  const q = useDebouncedValue(searchInput.trim());
  const [status, setStatus] = useState<IStatus>();
  const [registerCashier, setRegisterCashier] = useState<string>();
  const [range, setRange] = useState<[string, string]>();
  const [sort, setSort] = useState<ISort>("paid");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<ICollectionListRequest["pageSize"]>(20);
  const [lastQuery, setLastQuery] = useState(q);
  if (lastQuery !== q) {
    setLastQuery(q);
    setPage(1);
  }
  const register = useCollections(
        {
          page,
          pageSize,
          q: q || undefined,
          status,
          cashierId: canAll ? registerCashier : undefined,
          from: range?.[0],
          through: range?.[1],
          sort,
          direction,
        },
    canMoney,
  );

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<ICollectionRow> | SorterResult<ICollectionRow>[],
  ) => {
    const st = Array.isArray(sorter) ? sorter[0] : sorter;
    const key = st?.columnKey as ISort | undefined;
    if (key && SORTABLE.includes(key) && st.order) {
      setSort(key);
      setDirection(st.order === "descend" ? "desc" : "asc");
    } else {
      setSort("paid");
      setDirection("desc");
    }
    const size = (pagination.pageSize ?? 20) as ICollectionListRequest["pageSize"];
    setPage(size !== pageSize ? 1 : (pagination.current ?? 1));
    setPageSize(size);
  };

  const methods = products.data?.methods ?? (["cash", "gcash", "bank"] as const);
  const closeCount = () => {
    setCounting(undefined);
    setCountError(undefined);
    setCountFields({});
  };

  return {
    themeVars: themeTokenVars(token),
    canMoney,
    canAll,
    actor: profile?.name ?? "you",
    title: canAll ? "Collected" : "My collections",

    day,
    setDay: (v?: string) => setDay(v || manilaDay()),
    today: manilaDay(),
    cashierId,
    setCashierId,
    cashierOptions: cashiers.map((c) => ({ value: c.id, label: c.name })),
    summaryLoading: summary.isPending && canMoney,
    summaryError: summary.error ? spctErrorMessage(summary.error, "The day's totals didn't load.") : undefined,
    refetchSummary: () => void summary.refetch(),
    methodTotals: s
      ? [...methods.map((m) => ({ key: m, label: METHOD_LABEL[m], ...s.methods[m] })), { key: "total", label: "All methods", ...s.totals }]
      : [],
    cashiers,

    canCount: can("pay"),
    counting,
    openCount: (c?: { id: string; name: string; cash: { net: number } }) =>
      setCounting(c ? { cashierId: canAll ? c.id : undefined, name: c.name, expected: c.cash.net } : { name: profile?.name ?? "My drawer", expected: canAll ? undefined : 0 }),
    closeCount,
    countError,
    countFields,
    isCounting: count.isPending,
    saveCount: (v: ICountForm) => {
      if (!counting) return;
      setCountError(undefined);
      setCountFields({});
      const counted = parsePesos(v.counted);
      if (counted === undefined) {
        setCountFields({ counted: "Enter the cash counted in pesos, like 3,000 or 2,950.50." });
        return;
      }
      count.mutate(
        { day, counted, ...(v.note?.trim() ? { note: v.note.trim() } : {}), ...(counting.cashierId ? { cashierId: counting.cashierId } : {}) },
        {
          onSuccess: (r) => {
            closeCount();
            const d = r.data;
            void message.success(
              d.variance === 0
                ? `Count saved: ${formatCentavos(d.counted)}, matches the expected cash.`
                : `Count saved: ${formatCentavos(d.counted)} against ${formatCentavos(d.expected)} expected (${d.variance > 0 ? "+" : "−"}${formatCentavos(Math.abs(d.variance))}).`,
            );
          },
          onError: (error) => {
            setCountFields(spctFieldErrors(error));
            setCountError(merchErrorMessage(error, "Couldn't save the count."));
          },
        },
      );
    },

    rows: register.data?.items ?? [],
    total: register.data?.total ?? 0,
    page,
    pageSize,
    isFirstLoad: register.isPending && register.fetchStatus !== "idle",
    isFetching: register.isFetching,
    error: register.error ? spctErrorMessage(register.error, "The payment register didn't load.") : undefined,
    refetch: () => void register.refetch(),
    searchInput,
    setSearchInput,
    status,
    setStatus: (v?: IStatus) => {
      setStatus(v);
      setPage(1);
    },
    registerCashier,
    setRegisterCashier: (v?: string) => {
      setRegisterCashier(v);
      setPage(1);
    },
    range,
    setRange: (v?: [string, string]) => {
      setRange(v);
      setPage(1);
    },
    isFiltered: !!(q || status || registerCashier || range),
    clearFilters: () => {
      setSearchInput("");
      setStatus(undefined);
      setRegisterCashier(undefined);
      setRange(undefined);
      setPage(1);
    },
    sortOrder: (key: ISort) => (sort === key ? (direction === "asc" ? "ascend" : "descend") : null) as "ascend" | "descend" | null,
    onTableChange,
    openOrder: (orderId: string) => openOrder(orderId),
  };
};
