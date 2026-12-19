import { useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IOperationCreateRequest, IOperationUpdateRequest } from "../../models/data/spct/spct.eventday.request";
import type { IncidentPriority, IncidentStatus, IOperationDetail } from "../../models/data/spct/spct.eventday.response";
import { SpctEventDayServices } from "../../services/data/spct/spct.eventday.services";
import { useEventDayDeskStore } from "../../store/data/spct/eventday.desk.store";
import { useStaffMutation } from "../data/spct/spct.hook";
import { useOperation } from "../data/spct/spct.eventday.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useEventDaySummary } from "./eventday.top.hook";
import { spctErrorMessage, spctFieldErrors } from "../../utils/spct.error.utils";
import { VENUE } from "../../utils/spct.eventday.utils";
import { deskErrorMessage, isStaleError, staleMessage } from "../../utils/spct.raffle.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

export interface IIncidentForm {
  title: string;
  /** A station id, or VENUE. */
  location: string;
  priority: IncidentPriority;
  ownerLabel: string;
  status: IncidentStatus;
  note: string;
}

/** Only what changed, plus the note every save needs. */
export const incidentChanges = (before: IOperationDetail, v: IIncidentForm): IOperationUpdateRequest => {
  const stationId = v.location === VENUE ? null : v.location;
  return {
    ...(v.title.trim() !== before.title ? { title: v.title.trim() } : {}),
    ...(stationId !== before.stationId ? { stationId } : {}),
    ...(v.ownerLabel.trim() !== before.ownerLabel ? { ownerLabel: v.ownerLabel.trim() } : {}),
    ...(v.priority !== before.priority ? { priority: v.priority } : {}),
    ...(v.status !== before.status ? { status: v.status } : {}),
    note: v.note.trim(),
  };
};

/**
 * Log incident / Update incident, with the record's full history. Every save carries a note
 * (what was done, or what's next); an update sends the record's version, and a 412 reloads it
 * and keeps the dialog open so the note isn't lost.
 */
export const useIncidentModalHook = () => {
  const { token } = useToken();
  const incident = useEventDayDeskStore((s) => s.incident);
  const openIncident = useEventDayDeskStore((s) => s.openIncident);
  const summary = useEventDaySummary();
  const id = incident && incident !== "new" ? incident : undefined;
  const record = useOperation(id);
  const [error, setError] = useState<string>();
  const [stale, setStale] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const sendCreate = useWriteKey();
  const sendUpdate = useWriteKey();

  const create = useStaffMutation((body: IOperationCreateRequest) => sendCreate(body, (key) => SpctEventDayServices.createRecord(body, key)));
  const update = useStaffMutation((v: { id: string; version: number; body: IOperationUpdateRequest }) =>
    sendUpdate(v, (key) => SpctEventDayServices.updateRecord(v.id, v.body, v.version, key)),
  );

  const stations = summary.data?.stations ?? [];
  const stationLabel = (sid: string | null | undefined) => (sid ? (stations.find((s) => s.id === sid)?.label ?? "Station") : "Venue");

  const close = () => {
    openIncident(undefined);
    setError(undefined);
    setFieldErrors({});
    setStale(false);
  };

  const failed = (fallback: string) => (e: unknown) => {
    if (isStaleError(e)) {
      setStale(true);
      setError(undefined);
      void record.refetch();
      return;
    }
    setFieldErrors(spctFieldErrors(e));
    setError(deskErrorMessage(e, fallback, "incident"));
  };

  const detail = record.data?.id === id ? record.data : undefined;

  return {
    themeVars: themeTokenVars(token),
    open: !!incident,
    isNew: incident === "new",
    detail,
    isLoading: !!id && !detail && !record.error,
    loadError: record.error ? spctErrorMessage(record.error, "This incident didn't load.") : undefined,
    retry: () => void record.refetch(),
    staleNotice: stale ? staleMessage("incident") : undefined,
    locationOptions: [{ value: VENUE, label: "Venue" }, ...stations.map((s) => ({ value: s.id, label: s.label }))],
    stationLabel,
    error,
    fieldErrors,
    isSaving: create.isPending || update.isPending,
    close,
    initial: (d?: IOperationDetail): Partial<IIncidentForm> =>
      d
        ? {
            title: d.title,
            location: d.stationId ?? VENUE,
            priority: (d.priority ?? "Normal") as IncidentPriority,
            ownerLabel: d.ownerLabel ?? "",
            status: d.status as IncidentStatus,
            note: "",
          }
        : { location: VENUE, priority: "Normal", status: "Open" },
    save: (v: IIncidentForm) => {
      setError(undefined);
      setFieldErrors({});
      if (incident === "new") {
        const body: IOperationCreateRequest = {
          kind: "incident",
          title: v.title.trim(),
          stationId: v.location === VENUE ? null : v.location,
          ownerLabel: v.ownerLabel.trim(),
          priority: v.priority,
          status: v.status,
          note: v.note.trim(),
        };
        create.mutate(body, {
          onSuccess: () => {
            close();
            void message.success(`Incident logged: ${body.title}.`);
          },
          onError: failed("Couldn't log the incident. Try again."),
        });
        return;
      }
      if (!detail) return;
      update.mutate(
        { id: detail.id, version: detail.version, body: incidentChanges(detail, v) },
        {
          onSuccess: () => {
            close();
            void message.success(v.status === "Resolved" && detail.status !== "Resolved" ? "Incident resolved." : "Incident updated.");
          },
          onError: failed("Couldn't save the incident. Try again."),
        },
      );
    },
  };
};
