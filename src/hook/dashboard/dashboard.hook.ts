import { useEffect, useState } from "react";
import { message } from "antd";
import { useNavigate, useSearchParams } from "react-router";
import { RegistrantStatusEnum } from "../../enums/registrant.status.enum";
import type { IRegistrantListItemResponse } from "../../models/data/registrant/registrant.response";
import {
  exportsPath,
  registrantDetailPath,
  registrantsAllPath,
} from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatLongDate } from "../../utils/format.utils";
import { useCurrentEventHook } from "../event/current.event.hook";
import { useDashboardSummary } from "../data/dashboard/dashboard.hook";
import { useBatches, useRegistrants } from "../data/registrant/registrant.hook";
import { usePaymentQueue } from "../data/payment/payment.hook";

/** How long typing pauses before the table is searched. */
const SEARCH_DELAY_MS = 350;

export const PAGE_SIZES = [8, 20, 50];

export type IStatusFilter = "all" | RegistrantStatusEnum;

/** The table's optional columns; the registrant and actions always show. */
export const OPTIONAL_COLUMNS = [
  { key: "batch", label: "Batch" },
  { key: "type", label: "Type" },
  { key: "method", label: "Method" },
  { key: "amount", label: "Amount" },
  { key: "status", label: "Status" },
  { key: "updatedAt", label: "Last update" },
] as const;

export type IOptionalColumn = (typeof OPTIONAL_COLUMNS)[number]["key"];

const gateLine = (gatesOpen: boolean, status: string) => {
  if (status === "closed") return "event closed";
  return gatesOpen ? "gates open" : "gates closed";
};

/**
 * Everything the dashboard does: the headline figures, the registrants table
 * (status, search, batch filters, paging, selection, columns) and opening the
 * payment review drawer. The page only renders what this returns.
 */
export const useDashboardHook = () => {
  const navigate = useNavigate();
  const { event, eventId } = useCurrentEventHook();
  const summary = useDashboardSummary(eventId);
  const queue = usePaymentQueue(eventId == null ? null : { eventId });

  // The header's global search lands here as ?q=; a new query replaces
  // whatever was typed in the table's own box.
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get("q") ?? "";
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlQuery);
  const [searchInput, setSearchInput] = useState(urlQuery);
  if (urlQuery !== seenUrlQuery) {
    setSeenUrlQuery(urlQuery);
    setSearchInput(urlQuery);
  }

  const [search, setSearch] = useState(urlQuery.trim());
  const [status, setStatusState] = useState<IStatusFilter>("all");
  const [batches, setBatches] = useState<number[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const [selected, setSelected] = useState<IRegistrantListItemResponse[]>([]);
  const [visibleColumns, setVisibleColumns] = useState<IOptionalColumn[]>(
    OPTIONAL_COLUMNS.map((c) => c.key),
  );
  // `session` changes on every opening; the drawer is keyed by it, so each
  // opening starts fresh on the proof asked for.
  const [drawer, setDrawer] = useState<{ open: boolean; proofId?: string; session: number }>({
    open: false,
    session: 0,
  });

  // Search once typing settles, not on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const list = useRegistrants(
    eventId == null
      ? null
      : {
          eventId,
          status: status === "all" ? undefined : status,
          search: search || undefined,
          batches: batches.length ? batches : undefined,
          page,
          pageSize,
        },
  );
  const batchList = useBatches(eventId);

  const setStatus = (next: IStatusFilter) => {
    setStatusState(next);
    setPage(1);
  };
  const addBatch = (batch: number) => {
    setBatches((current) => (current.includes(batch) ? current : [...current, batch]));
    setPage(1);
  };
  const removeBatch = (batch: number) => {
    setBatches((current) => current.filter((b) => b !== batch));
    setPage(1);
  };
  const clearFilters = () => {
    setBatches([]);
    setSelected([]);
    setPage(1);
  };

  const copyReferences = async () => {
    const text = selected.map((r) => r.referenceNo).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      message.success(
        `Copied ${selected.length} reference ${selected.length === 1 ? "number" : "numbers"}.`,
      );
    } catch {
      message.error("Couldn't reach the clipboard. Select the rows' references by hand.");
    }
  };

  const copyReference = async (row: IRegistrantListItemResponse) => {
    try {
      await navigator.clipboard.writeText(row.referenceNo);
      message.success(`Copied ${row.referenceNo}.`);
    } catch {
      message.error("Couldn't reach the clipboard.");
    }
  };

  const toggleColumn = (key: IOptionalColumn) =>
    setVisibleColumns((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : [...current, key],
    );

  const data = list.data;
  const firstRow = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const lastRow = data ? Math.min(data.page * data.pageSize, data.total) : 0;

  return {
    subtitle: event
      ? `${formatLongDate(event.startsAt)} · ${event.venue} · ${gateLine(event.gatesOpen, event.status)}`
      : undefined,
    isLive: event?.status === "live",
    summary: summary.data,
    summaryError: summary.isError
      ? getApiErrorMessage(summary.error, "Couldn't load the figures.")
      : undefined,
    refetchSummary: summary.refetch,
    proofsWaiting: queue.data?.counts.all ?? 0,

    // Table
    status,
    setStatus,
    counts: data?.counts,
    searchInput,
    setSearchInput,
    batches,
    addBatch,
    removeBatch,
    batchOptions: (batchList.data ?? []).filter((b) => !batches.includes(b.batch)),
    clearFilters,
    rows: data?.items ?? [],
    total: data?.total ?? 0,
    firstRow,
    lastRow,
    isLoading: list.isLoading,
    isFetching: list.isFetching,
    listError: list.isError ? getApiErrorMessage(list.error, "Couldn't load registrants.") : undefined,
    refetchList: list.refetch,
    page,
    pageSize,
    changePage: (nextPage: number, nextSize: number) => {
      setPage(nextSize === pageSize ? nextPage : 1);
      setPageSize(nextSize);
    },
    selected,
    setSelected,
    copyReferences,
    copyReference,
    visibleColumns,
    toggleColumn,

    // Navigation
    viewRegistrant: (id: string) => navigate(registrantDetailPath(id)),
    goToExports: () => navigate(exportsPath),
    addRegistrant: () => navigate(`${registrantsAllPath}?add=1`),

    // Payment review drawer
    drawer,
    openReview: (proofId?: string) =>
      setDrawer((current) => ({ open: true, proofId, session: current.session + 1 })),
    closeReview: () => setDrawer((current) => ({ ...current, open: false })),
  };
};

export type IDashboardHook = ReturnType<typeof useDashboardHook>;
