import { useEffect, useRef, useState } from "react";
import type { InputRef } from "antd";
import { useToken } from "../../App";
import type { ICheckInRequest } from "../../models/data/spct/spct.staff.request";
import type { IAttendeeRow } from "../../models/data/spct/spct.staff.response";
import { SpctStaffServices } from "../../services/data/spct/spct.staff.services";
import { useStationStore } from "../../store/data/spct/station.store";
import { useStaffMutation, useStations } from "../data/spct/spct.hook";
import { useAttendeeSearch } from "../data/spct/spct.staff.hook";
import { useDebouncedValue } from "../common/debounced.value.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { isSpctError, spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** What the last scan or check-in did, shown large beside the scanner. */
export type ICheckInResult =
  | { kind: "admitted" | "already"; name: string; batch: number; arrivedAt: string; station: string }
  | { kind: "refused"; message: string; name?: string };

/** Refusals worded for the person at the gate. The server's own words are used for anything else. */
const REFUSED: Record<string, string> = {
  forbidden: "You don't have access to check people in.",
  pass_unknown: "This QR isn't a pass for this event. Search for the person by name.",
};

export const refusalMessage = (error: unknown) =>
  (isSpctError(error) && REFUSED[error.code]) || spctErrorMessage(error, "Couldn't check them in. Try again.");

/**
 * Check-in · Station. A scanner types the QR token and presses Enter; the
 * input keeps focus so the next scan goes straight in. Or search by name, check
 * their ID, and admit them by record. Every admission is decided on the server:
 * "already" means they came in before, and the time and station shown are that
 * first arrival's.
 */
export const useCheckInStationHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const stations = useStations();
  const storedStation = useStationStore((s) => s.stationId);
  const setStationId = useStationStore((s) => s.setStationId);
  const stationId = stations.data?.some((s) => s.id === storedStation) ? storedStation : undefined;
  const scanRef = useRef<InputRef>(null);

  const [scanInput, setScanInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const q = useDebouncedValue(nameInput.trim());
  const search = useAttendeeSearch(q);
  const [result, setResult] = useState<ICheckInResult>();
  const [confirming, setConfirming] = useState<IAttendeeRow>();
  const [walkInOpen, setWalkInOpen] = useState(false);

  const send = useWriteKey();
  const checkIn = useStaffMutation((body: ICheckInRequest) => send(body, (key) => SpctStaffServices.checkIn(body, key)));

  const focusScan = () => scanRef.current?.focus();
  useEffect(() => {
    if (stationId) focusScan();
  }, [stationId]);

  const admit = async (body: ICheckInRequest, name?: string) => {
    try {
      const res = await checkIn.mutateAsync(body);
      const r = res.data;
      setResult({ kind: r.outcome, name: r.attendee.name, batch: r.attendee.batch, arrivedAt: r.arrivedAt, station: r.station });
    } catch (error) {
      setResult({ kind: "refused", message: refusalMessage(error), name });
    }
  };

  // The value comes from the input itself: a fast scanner can press Enter before React re-renders.
  const scan = async (typed?: string) => {
    const value = (typed ?? scanInput).trim();
    setScanInput("");
    if (!value) return;
    if (!stationId) {
      setResult({ kind: "refused", message: "Choose this desk's station first." });
      return;
    }
    await admit({ stationId, token: value });
    focusScan();
  };

  const confirmAdmit = async () => {
    if (!confirming || !stationId) return;
    const person = confirming;
    setConfirming(undefined);
    await admit({ stationId, attendeeId: person.id }, person.name);
    setNameInput("");
    focusScan();
  };

  return {
    themeVars: themeTokenVars(token),
    stations: stations.data ?? [],
    stationsLoading: stations.isPending,
    stationsError: stations.error ? spctErrorMessage(stations.error, "The stations didn't load.") : undefined,
    stationId,
    stationLabel: stations.data?.find((s) => s.id === stationId)?.label,
    chooseStation: setStationId,
    scanRef,
    scanInput,
    setScanInput,
    scan,
    isChecking: checkIn.isPending,
    result,
    clearResult: () => setResult(undefined),
    nameInput,
    setNameInput,
    hasQuery: q.length >= 2,
    matches: search.data?.items ?? [],
    isSearching: search.isFetching,
    searchError: search.error ? spctErrorMessage(search.error, "The search didn't work.") : undefined,
    confirming,
    askConfirm: (row: IAttendeeRow) => setConfirming(row),
    cancelConfirm: () => {
      setConfirming(undefined);
      focusScan();
    },
    confirmAdmit,
    canWalkIn: can("check"),
    walkInOpen,
    openWalkIn: () => setWalkInOpen(true),
    closeWalkIn: () => {
      setWalkInOpen(false);
      focusScan();
    },
    /** A walk-in who was admitted shows here like any other admission. */
    showWalkInAdmitted: (r: { name: string; batch: number; arrivedAt: string }) =>
      setResult({ kind: "admitted", ...r, station: stations.data?.find((s) => s.id === stationId)?.label ?? "" }),
    focusScan,
  };
};
