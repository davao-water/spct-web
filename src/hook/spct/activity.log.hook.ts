import { useDeferredValue, useMemo } from "react";
import { useSearchParams } from "react-router";
import type { AuditPageSize, AuditSort, IAuditRequest } from "../../models/data/spct/spct.audit.request";
import { reportsPath } from "../../routes/common/main.route";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { writeReportQuery } from "../../utils/spct.reports.utils";
import { useAuditLog } from "../data/spct/spct.audit.hook";
import { useStaffProfile } from "../data/spct/spct.hook";
import { useStaffAccess } from "./staff.access.hook";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SORTS: AuditSort[] = ["time", "user", "activity", "record", "reason"];
const SIZES: AuditPageSize[] = [10, 20, 50, 100];

interface IActivityQuery {
  from?: string;
  through?: string;
  q?: string;
  sort?: AuditSort;
  direction?: "asc" | "desc";
  page: number;
  pageSize: AuditPageSize;
}

/** The screen's state from the address, so a filtered log can be linked and survives a reload. */
const readQuery = (params: URLSearchParams): IActivityQuery => {
  const day = (k: string) => {
    const v = params.get(k);
    return v && DAY.test(v) ? v : undefined;
  };
  let from = day("from");
  let through = day("through");
  if (from && through && from > through) [from, through] = [through, from];
  const sort = params.get("sort") as AuditSort | null;
  const size = Number(params.get("pageSize")) as AuditPageSize;
  // Not trimmed: the search box reads from here, and a space typed between words must stay.
  const q = params.get("q");
  return {
    from,
    through,
    q: q?.trim() ? q.slice(0, 100) : undefined,
    sort: sort && SORTS.includes(sort) ? sort : undefined,
    direction: sort && SORTS.includes(sort) ? (params.get("direction") === "asc" ? "asc" : "desc") : undefined,
    page: Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1),
    pageSize: SIZES.includes(size) ? size : 20,
  };
};

const writeQuery = (q: IActivityQuery) => {
  const out = new URLSearchParams();
  for (const k of ["from", "through", "q", "sort", "direction"] as const) if (q[k]) out.set(k, String(q[k]));
  if (q.page > 1) out.set("page", String(q.page));
  if (q.pageSize !== 20) out.set("pageSize", String(q.pageSize));
  return out;
};

/**
 * The activity log: who did what, when, to which record and why. Filtered, sorted and paged on the
 * server; the CSV is the Reports page's activity-log report, which already audits every export.
 */
export const useActivityLogHook = () => {
  const profile = useStaffProfile();
  const { can } = useStaffAccess();
  const allowed = can("logs");
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => readQuery(params), [params]);
  // Typing updates the address at once; the request follows when React has time.
  const q = useDeferredValue(query.q);

  const request: IAuditRequest = {
    ...(query.from ? { from: query.from } : {}),
    ...(query.through ? { through: query.through } : {}),
    ...(q?.trim() ? { q: q.trim() } : {}),
    ...(query.sort ? { sort: query.sort, direction: query.direction } : {}),
    page: query.page,
    pageSize: query.pageSize,
  };
  const log = useAuditLog(request, allowed);

  const update = (patch: Partial<IActivityQuery>, resetPage = true) =>
    setParams(writeQuery({ ...query, ...(resetPage ? { page: 1 } : {}), ...patch }), { replace: true });

  const isFiltered = !!(query.from || query.through || query.q);
  // Exports need Reports as well as Logs; the report page takes the same days, search and sort.
  const exportPath = can("reports")
    ? `${reportsPath}?${writeReportQuery({
        area: "administration",
        report: "activity-log",
        from: query.from,
        through: query.through,
        q: query.q?.trim(),
        sort: query.sort,
        direction: query.sort ? query.direction : undefined,
        page: 1,
        pageSize: 20,
      }).toString()}`
    : undefined;

  return {
    isProfileLoading: profile.isPending,
    noAccess: !profile.isPending && !allowed,
    query,
    isFirstLoad: log.isPending,
    isFetching: log.isFetching,
    error: log.error ? spctErrorMessage(log.error, "The activity log didn't load.") : undefined,
    refetch: () => void log.refetch(),
    rows: log.data?.items ?? [],
    total: log.data?.total ?? 0,
    isFiltered,
    exportPath,
    setRange: (from?: string, through?: string) => update({ from, through }),
    setSearch: (value: string) => update({ q: value || undefined }),
    setSort: (sort?: AuditSort, direction?: "asc" | "desc") => update({ sort, direction: sort ? direction : undefined }),
    onPage: (page: number, size: number) =>
      size !== query.pageSize ? update({ pageSize: size as AuditPageSize }) : update({ page }, false),
    reset: () => update({ from: undefined, through: undefined, q: undefined }),
  };
};
