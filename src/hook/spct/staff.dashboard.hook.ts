import type { RegistrationSource } from "../../models/data/spct/spct.common.model";
import { useSpctDashboard } from "../data/spct/spct.hook";
import { SOURCE_LABEL } from "../../utils/spct.format.utils";
import { formatPercent } from "../../utils/format.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";

const SOURCES: RegistrationSource[] = ["online", "admin", "walk_in"];

/** Dashboard: the event's counts, fetched again every 5 seconds while the tab is open. */
export const useStaffDashboardHook = () => {
  const dashboard = useSpctDashboard();
  const d = dashboard.data;
  const sources = SOURCES.map((source) => ({ source, label: SOURCE_LABEL[source], count: d?.bySource[source] ?? 0 }));
  const largest = Math.max(1, ...sources.map((s) => s.count));

  return {
    data: d,
    isLoading: dashboard.isPending,
    error: dashboard.error ? spctErrorMessage(dashboard.error, "The dashboard didn't load.") : undefined,
    refetch: () => void dashboard.refetch(),
    presentShare: d ? formatPercent(d.present, d.active) : "",
    sources: sources.map((s) => ({ ...s, width: `${(s.count / largest) * 100}%` })),
  };
};
