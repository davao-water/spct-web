import { useQuery } from "@tanstack/react-query";
import DashboardServices from "../../../services/data/dashboard/dashboard.services";
import type { IDashboardSummaryResponse } from "../../../models/data/dashboard/dashboard.response";

export const dashboardQueryKey = ["dashboard"];

/** How often the live figures refresh on their own. */
const LIVE_REFRESH_MS = 30_000;

/** The headline cards. Refreshes itself while the screen is open. */
export const useDashboardSummary = (eventId: number | null) =>
  useQuery<IDashboardSummaryResponse>({
    queryKey: [...dashboardQueryKey, eventId],
    queryFn: () => DashboardServices.getSummary({ eventId: eventId as number }),
    enabled: eventId != null,
    refetchInterval: LIVE_REFRESH_MS,
  });
