import { useState } from "react";
import { useNavigate } from "react-router";
import type { IDepartment } from "../../models/data/registrant/registrant.response";
import { exportsPath, registrantsAllPath } from "../../routes/common/main.route";
import { getApiErrorMessage } from "../../utils/error.utils";
import { formatCount } from "../../utils/format.utils";
import { useBatchStats } from "../data/registrant/registrant.admin.hook";
import { useCurrentEventHook } from "../event/current.event.hook";

const PAGE_SIZE = 10;

/** Registrants · Batches: registrations per batch, ranked, with the department filter. */
export const useBatchesHook = () => {
  const navigate = useNavigate();
  const { eventId } = useCurrentEventHook();
  const [search, setSearchState] = useState("");
  const [department, setDepartmentState] = useState<IDepartment>();
  const [page, setPage] = useState(1);

  const stats = useBatchStats(eventId == null ? null : { eventId, department });
  const items = stats.data?.items ?? [];
  const top = items[0];
  // Rank is the batch's place among all batches, so it survives searching.
  const ranked = items.map((row, index) => ({ ...row, rank: index + 1 }));
  const query = search.trim();
  const rows = query ? ranked.filter((row) => String(row.batch).includes(query)) : ranked;

  return {
    subtitle: stats.data
      ? `${formatCount(items.length)} of ${formatCount(stats.data.activeBatches)} active batches represented`
      : undefined,
    represented: items.length,
    activeBatches: stats.data?.activeBatches ?? 0,
    top,
    namesShown: stats.data?.namesShown ?? 0,
    search,
    setSearch: (value: string) => {
      setSearchState(value);
      setPage(1);
    },
    department,
    setDepartment: (value?: IDepartment) => {
      setDepartmentState(value);
      setPage(1);
    },
    rows,
    page,
    pageSize: PAGE_SIZE,
    setPage,
    topRegistered: top?.registered ?? 0,
    isLoading: stats.isLoading,
    error: stats.isError ? getApiErrorMessage(stats.error, "Couldn’t load the batches.") : undefined,
    refetch: stats.refetch,
    openBatch: (batch: number) => navigate(`${registrantsAllPath}?batch=${batch}`),
    goToExports: () => navigate(exportsPath),
  };
};
