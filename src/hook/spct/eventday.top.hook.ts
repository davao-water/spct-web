import { useState } from "react";
import { message } from "antd";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import type { IOperationCreateRequest } from "../../models/data/spct/spct.eventday.request";
import type { StationStatus } from "../../models/data/spct/spct.eventday.response";
import { checkInPath, eventDayIncidentsPath, eventDayOverviewPath, eventDayReadinessPath } from "../../routes/common/main.route";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useEventDayDeskStore } from "../../store/data/spct/eventday.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useOperationsSummary } from "../data/spct/spct.eventday.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { formatCount } from "../../utils/format.utils";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { eventDate } from "../../utils/spct.eventday.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** The operations summary, refreshed every 30 s; every event-day tab reads the same one. */
export const useEventDaySummary = () => {
  const { can } = useStaffAccess();
  return useOperationsSummary(can("operations"));
};

/** The head of every event-day tab: banner, four cards and the Log incident button. */
export const useEventDayTopHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const summary = useEventDaySummary();
  const openIncident = useEventDayDeskStore((s) => s.openIncident);
  const s = summary.data;

  return {
    themeVars: themeTokenVars(token),
    error: summary.error ? spctErrorMessage(summary.error, "The event-day summary didn't load.") : undefined,
    retry: () => void summary.refetch(),
    venue: s?.event.venue,
    date: s ? eventDate(s.event.startsAt) : "",
    canLog: can("operations"),
    logIncident: () => openIncident("new"),
    metrics: [
      {
        key: "stations",
        title: "Stations",
        value: s ? `${s.ready} / ${s.stations.length}` : "—",
        foot: "Reported ready",
        go: () => navigate(eventDayOverviewPath),
      },
      {
        key: "checks",
        title: "Readiness",
        value: s ? `${s.checksDone} / ${s.checks.length}` : "—",
        foot: "Checks complete",
        go: () => navigate(eventDayReadinessPath),
      },
      {
        key: "incidents",
        title: "Open incidents",
        value: s ? formatCount(s.openIncidents.length) : "—",
        foot: "Awaiting resolution",
        go: () => navigate(eventDayIncidentsPath),
      },
      {
        key: "present",
        title: "Checked in",
        value: s ? `${formatCount(s.present)} / ${formatCount(s.active)}` : "—",
        foot: "Of active registrations",
        go: can("check") ? () => navigate(checkInPath) : undefined,
      },
    ],
  };
};

export interface IStationForm {
  lead: string;
  status: StationStatus;
  note?: string;
}

/** Update a station's status and lead. Sends the station's version; each update stays as history. */
export const useStationUpdateHook = () => {
  const { token } = useToken();
  const stationId = useEventDayDeskStore((s) => s.stationId);
  const openStation = useEventDayDeskStore((s) => s.openStation);
  const summary = useEventDaySummary();
  const station = summary.data?.stations.find((s) => s.id === stationId);
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const send = useWriteKey();
  const save = useStaffMutation((v: { body: IOperationCreateRequest; version: number }) =>
    send(v, (key) => SpctEventDayServices.createRecord(v.body, key, v.version)),
  );

  const close = () => {
    openStation(undefined);
    setError(undefined);
    setFieldErrors({});
  };

  return {
    themeVars: themeTokenVars(token),
    open: !!stationId,
    station,
    error,
    fieldErrors,
    isSaving: save.isPending,
    close,
    submit: (v: IStationForm) => {
      if (!station) return;
      setError(undefined);
      setFieldErrors({});
      const note = v.note?.trim();
      save.mutate(
        {
          body: { kind: "station_update", stationId: station.id, status: v.status, ownerLabel: v.lead.trim(), ...(note ? { note } : {}) },
          version: station.version,
        },
        {
          onSuccess: () => {
            close();
            void message.success(`${station.label}: ${v.status}.`);
          },
          onError: (e) => {
            if (isStaleError(e)) {
              close();
              void summary.refetch();
              void message.warning(staleMessage("station"));
              return;
            }
            setFieldErrors(spctFieldErrors(e));
            setError(deskErrorMessage(e, "Couldn't update the station. Try again.", "station"));
          },
        },
      );
    },
  };
};
