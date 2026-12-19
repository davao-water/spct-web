import { useNavigate } from "react-router";
import { checkInPath, eventDayIncidentsPath, merchReleasingPath, monitorPath, rafflePath } from "../../routes/common/main.route";
import { useEventDayDeskStore } from "../../store/data/spct/eventday.desk.store";
import { useEventDaySummary } from "./eventday.top.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCount } from "../../utils/format.utils";

/** Event day · Overview: stations, the event desk shortcuts and the top open incidents. */
export const useEventDayOverviewHook = () => {
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const summary = useEventDaySummary();
  const openStation = useEventDayDeskStore((s) => s.openStation);
  const openIncident = useEventDayDeskStore((s) => s.openIncident);
  const s = summary.data;

  // Each shortcut goes only to a screen this person can open; otherwise the figure shows alone.
  const desk = s
    ? [
        { key: "in", label: "Checked in", value: `${formatCount(s.present)} / ${formatCount(s.active)}`, go: can("check") ? () => navigate(checkInPath) : undefined },
        {
          key: "pickup",
          label: "Paid, awaiting pickup",
          value: formatCount(s.awaitingPickup),
          go: can("release") ? () => navigate(merchReleasingPath) : undefined,
        },
        { key: "raffle", label: "Eligible for raffle", value: formatCount(s.eligible), go: can("raffle") ? () => navigate(rafflePath) : undefined },
        { key: "display", label: "Venue display", value: "Live event monitor", go: can("monitor") ? () => navigate(monitorPath) : undefined },
      ]
    : [];

  return {
    isFirstLoad: summary.isPending,
    hasData: !!s,
    stations: s?.stations ?? [],
    ready: s?.ready ?? 0,
    desk,
    incidents: (s?.openIncidents ?? []).slice(0, 4),
    moreIncidents: Math.max(0, (s?.openIncidents.length ?? 0) - 4),
    canUpdate: can("operations"),
    updateStation: (id: string) => openStation(id),
    review: (id: string) => openIncident(id),
    goIncidents: () => navigate(eventDayIncidentsPath),
  };
};
