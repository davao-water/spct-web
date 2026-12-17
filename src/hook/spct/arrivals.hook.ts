import { useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { IArrivalRow } from "../../models/data/spct/spct.staff.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useArrivals, useStaffMutation, useStations } from "../data/spct/spct.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** Check-in · Arrivals: the latest admissions, newest first, refreshed every 5 seconds. */
export const useArrivalsHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const [stationId, setStationId] = useState<string>();
  const arrivals = useArrivals(stationId);
  const stations = useStations();
  const send = useWriteKey();
  const [undoing, setUndoing] = useState<IArrivalRow>();

  const undo = useStaffMutation((v: { id: string; reason: string }) =>
    send(v, (key) => SpctStaffServices.undoCheckIn(v.id, v.reason, key)),
  );

  return {
    themeVars: themeTokenVars(token),
    rows: arrivals.data?.items ?? [],
    total: arrivals.data?.total ?? 0,
    isLoading: arrivals.isPending,
    error: arrivals.error ? spctErrorMessage(arrivals.error, "The arrivals didn't load.") : undefined,
    refetch: () => void arrivals.refetch(),
    stationId,
    setStationId,
    stationOptions: (stations.data ?? []).map((s) => ({ value: s.id, label: s.label })),
    canUndo: can("undo"),
    undoing,
    openUndo: (row: IArrivalRow) => setUndoing(row),
    closeUndo: () => setUndoing(undefined),
    isUndoing: undo.isPending,
    submitUndo: (reason: string) => {
      if (!undoing) return;
      undo.mutate(
        { id: undoing.id, reason },
        {
          onSuccess: () => {
            setUndoing(undefined);
            void message.success("Check-in undone. They can be checked in again.");
          },
          onError: (error) => void message.error(spctErrorMessage(error, "Couldn't undo the check-in.")),
        },
      );
    },
  };
};
