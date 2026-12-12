import { useEffect, useState } from "react";
import dayjs from "dayjs";
import type { IAuditLogRequest } from "../../models/data/settings/settings.request";
import { useAuditLog } from "../data/settings/settings.hook";
import { useCurrentEventHook } from "../event/current.event.hook";
import { auditActionLabel, recordNoun } from "./settings.common.hook";

const PAGE_SIZE = 20;

export type IAuditRange = "all" | "today" | "7d" | "30d";

export const AUDIT_RANGES: { value: IAuditRange; label: string }[] = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
];

const rangeStart = (range: IAuditRange) => {
  if (range === "today") return dayjs().startOf("day").toISOString();
  if (range === "7d") return dayjs().subtract(7, "day").toISOString();
  if (range === "30d") return dayjs().subtract(30, "day").toISOString();
  return undefined;
};

/** `from` is fixed when the range is picked, so the query key holds still between renders. */
type IFilters = Pick<IAuditLogRequest, "staffId" | "action" | "recordType" | "from"> & { range: IAuditRange };

/** Settings · Audit log: every admin action for the event, newest first, filtered and paged. */
export const useAuditSettingsHook = () => {
  const { eventId } = useCurrentEventHook();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<IFilters>({ range: "all" });
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");

  // Search once typing pauses, not on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const request: IAuditLogRequest | null = eventId
    ? {
        eventId,
        page,
        pageSize: PAGE_SIZE,
        search: query || undefined,
        staffId: filters.staffId,
        action: filters.action,
        recordType: filters.recordType,
        from: filters.from,
      }
    : null;
  const log = useAuditLog(request);
  const data = log.data;

  // Any new filter starts again from the first page.
  const filter = (next: Partial<Omit<IFilters, "from">>) => {
    setFilters((current) => {
      const range = next.range ?? current.range;
      return { ...current, ...next, from: next.range ? rangeStart(range) : current.from };
    });
    setPage(1);
  };

  const total = data?.total ?? 0;
  const first = total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const last = Math.min(page * PAGE_SIZE, total);

  return {
    items: data?.items ?? [],
    isLoading: log.isLoading,
    isFetching: log.isFetching,
    error: log.error,
    refetch: log.refetch,
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setPage(1);
    },
    filters,
    filter,
    staffOptions: [{ value: "", label: "All" }, ...(data?.staff ?? []).map((s) => ({ value: s.id, label: s.name }))],
    actionOptions: [
      { value: "", label: "All" },
      ...(data?.actions ?? []).map((a) => ({ value: a, label: auditActionLabel(a) })),
    ],
    recordOptions: [
      { value: "", label: "All" },
      ...(data?.recordTypes ?? []).map((r) => {
        const noun = recordNoun(r);
        return { value: r, label: noun.charAt(0).toUpperCase() + noun.slice(1) };
      }),
    ],
    showing: total ? `Showing ${first}–${last} of ${total.toLocaleString("en-PH")}` : "No actions match.",
    hasPrevious: page > 1,
    hasNext: page * PAGE_SIZE < total,
    previous: () => setPage((p) => Math.max(1, p - 1)),
    next: () => setPage((p) => p + 1),
  };
};
