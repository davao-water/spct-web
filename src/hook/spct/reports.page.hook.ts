import { useDeferredValue, useMemo } from "react";
import { useSearchParams } from "react-router";
import type { IReportFilters, IReportRequest, ReportPageSize } from "../../models/data/spct/spct.reports.request";
import type { IReportCard, IReportChart } from "../../models/data/spct/spct.reports.response";
import { useEventHome, useStaffProfile } from "../data/spct/spct.hook";
import { useReport } from "../data/spct/spct.reports.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { BATCH_MAX, BATCH_MIN } from "../../utils/spct.format.utils";
import {
  allowedAreas, describeFilters, findReport, readReportQuery, reportFilters, writeReportQuery, type IReportQuery,
} from "../../utils/spct.reports.utils";
import { useReportExportHook } from "./reports.export.hook";

/**
 * Reports: one route, the area and report (and every filter) in the address so a report can be
 * linked. The table is paged and sorted on the server; the area's cards and charts come from a
 * separate request that only the days and batch change, so paging and searching don't redo them.
 */
export const useReportsPageHook = () => {
  const profile = useStaffProfile();
  const { can } = useStaffAccess();
  const areas = useMemo(() => allowedAreas(can), [can]);
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => readReportQuery(params, areas), [params, areas]);
  const event = useEventHome();

  const area = areas.find((a) => a.key === query?.area);
  const def = area?.reports.find((r) => r.key === query?.report);
  // Typing in the search box updates the address at once; the request follows when React has time.
  const q = useDeferredValue(query?.q);
  const filters: IReportFilters = query ? reportFilters({ ...query, q }) : {};

  const tableRequest: IReportRequest = { ...filters, page: query?.page ?? 1, pageSize: query?.pageSize ?? 20, summary: 0 };
  const table = useReport(query?.report, tableRequest, !!query);

  // Administration has no summary on the server; every other area's first report carries it.
  const summaryReport = area && area.key !== "administration" ? area.reports[0].key : undefined;
  const summaryRequest: IReportRequest = { from: query?.from, through: query?.through, batch: query?.batch, page: 1, pageSize: 10 };
  const summary = useReport(summaryReport, summaryRequest, !!summaryReport);

  const meta = table.data?.report;
  const full = meta?.full ?? !!def?.full;
  const current = meta?.current ?? !!def?.current;
  const tagColumn = meta?.columns.find((c) => c.key === def?.tag);

  const update = (patch: Partial<IReportQuery>, resetPage = true) => {
    if (!query) return;
    setParams(writeReportQuery({ ...query, ...(resetPage ? { page: 1 } : {}), ...patch }), { replace: true });
  };

  /** Opens a report (in any area the staff member may open), keeping the days and batch where they apply. */
  const openReport = (key: string, extra: Partial<IReportFilters> = {}) => {
    const found = findReport(key);
    if (!query || !found || !areas.includes(found.area)) return;
    const next: IReportQuery = {
      area: found.area.key,
      report: key,
      page: 1,
      pageSize: query.pageSize,
      from: found.report.current ? undefined : query.from,
      through: found.report.current ? undefined : query.through,
      batch: found.report.full ? undefined : query.batch,
      ...extra,
    };
    setParams(writeReportQuery(next));
  };

  const chooseCard = (card: IReportCard) => openReport(card.report, card.status ? { status: card.status } : {});

  const chooseBar = (chart: IReportChart, key: string) => {
    if (chart.filter === "batch") openReport(chart.report, { batch: Number(key) });
    else if (chart.filter === "status") openReport(chart.report, { status: key });
    else if (chart.filter === "day") openReport(chart.report, { from: key, through: key });
    // An hour ("2027-05-16 15:00"): that day, and a search for times in that hour as they read on screen.
    else openReport(chart.report, { from: key.slice(0, 10), through: key.slice(0, 10), q: `${key.slice(0, 13)}:` });
  };

  const title = def ? `${area!.title} · ${def.title}` : "";
  const exporter = useReportExportHook(query?.report, filters, title);

  const minBatch = event.data?.batches.min ?? BATCH_MIN;
  const maxBatch = event.data?.batches.max ?? BATCH_MAX;
  const batchOptions = Array.from({ length: maxBatch - minBatch + 1 }, (_, i) => {
    const year = maxBatch - i;
    return { value: year, label: `Batch ${year}` };
  });

  const isFiltered = !!(query && (query.from || query.through || query.batch || query.q || query.status));

  return {
    isProfileLoading: profile.isPending,
    /** Signed in but with no report the API would answer. */
    noAccess: !profile.isPending && !areas.length,
    areas,
    query,
    area,
    def,
    meta,
    title,
    full,
    current,
    tagLabel: tagColumn?.label ?? "Status",
    tags: meta?.tags ?? [],
    filterText: meta ? describeFilters({ basis: meta.basis, full, current, zone: meta.zone }, filters) : "",

    isFirstLoad: table.isPending,
    isFetching: table.isFetching,
    error: table.error ? spctErrorMessage(table.error, "The report didn't load.") : undefined,
    refetch: () => void table.refetch(),
    columns: meta?.columns ?? [],
    rows: table.data?.items ?? [],
    total: table.data?.total ?? 0,
    totals: meta?.totals ?? {},
    zone: meta?.zone,

    cards: summary.data?.report.cards ?? [],
    charts: summary.data?.report.charts ?? [],
    isSummaryLoading: !!summaryReport && summary.isPending,
    summaryError: summary.error ? spctErrorMessage(summary.error, "The summary didn't load.") : undefined,

    batchOptions,
    isFiltered,
    chooseArea: (key: string) => {
      const next = areas.find((a) => a.key === key);
      if (next) openReport(next.reports[0].key);
    },
    chooseReport: (key: string) => openReport(key),
    chooseCard,
    chooseBar,
    setRange: (from?: string, through?: string) => update({ from, through }),
    setBatch: (batch?: number) => update({ batch }),
    setSearch: (value: string) => update({ q: value || undefined }),
    setStatus: (status?: string) => update({ status }),
    setSort: (sort?: string, direction?: "asc" | "desc") => update({ sort, direction: sort ? direction : undefined }),
    onPage: (page: number, size: number) =>
      size !== query?.pageSize ? update({ pageSize: size as ReportPageSize }) : update({ page }, false),
    reset: () => update({ from: undefined, through: undefined, batch: undefined, q: undefined, status: undefined, sort: undefined, direction: undefined }),

    filters,
    exporter,
  };
};
