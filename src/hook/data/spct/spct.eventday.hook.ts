import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { IAwardListRequest, IDrawFilter, IDrawListRequest, IOperationListRequest, IPrizeListRequest } from "../../../models/data/spct/spct.eventday.request";
import { SpctEventDayServices } from "../../../services/data/spct/spct.eventday.services";

/** Staff keys sit under "spct-staff", so any staff write (and logout) refreshes or drops them. */
export const eventDayKeys = {
  raffleSummary: (f: IDrawFilter) => ["spct-staff", "raffle-summary", f] as const,
  prizes: (p: IPrizeListRequest) => ["spct-staff", "prizes", p] as const,
  draws: (p: IDrawListRequest) => ["spct-staff", "draws", p] as const,
  draw: (id: string) => ["spct-staff", "draw", id] as const,
  awards: (p: IAwardListRequest) => ["spct-staff", "awards", p] as const,
  monitor: ["spct-staff", "monitor"] as const,
  operationsSummary: ["spct-staff", "operations-summary"] as const,
  operations: (p: IOperationListRequest) => ["spct-staff", "operations", p] as const,
  operation: (id: string) => ["spct-staff", "operation", id] as const,
  /** The venue screen's feed: not a staff key, so a staff logout elsewhere never touches it. */
  display: ["spct-display", "feed"] as const,
};

export const useRaffleSummary = (filter: IDrawFilter, enabled = true) =>
  useQuery({ queryKey: eventDayKeys.raffleSummary(filter), queryFn: () => SpctEventDayServices.raffleSummary(filter), placeholderData: keepPreviousData, enabled });
export const usePrizes = (p: IPrizeListRequest, enabled = true) =>
  useQuery({ queryKey: eventDayKeys.prizes(p), queryFn: () => SpctEventDayServices.prizes(p), placeholderData: keepPreviousData, enabled });
export const useDraws = (p: IDrawListRequest, enabled = true) =>
  useQuery({ queryKey: eventDayKeys.draws(p), queryFn: () => SpctEventDayServices.draws(p), placeholderData: keepPreviousData, enabled });
/** A stored draw for replay; reading it never draws. */
export const useDraw = (id: string | undefined) =>
  useQuery({ queryKey: eventDayKeys.draw(id ?? ""), queryFn: () => SpctEventDayServices.draw(id!), enabled: !!id });
export const useAwards = (p: IAwardListRequest, enabled = true) =>
  useQuery({ queryKey: eventDayKeys.awards(p), queryFn: () => SpctEventDayServices.awards(p), placeholderData: keepPreviousData, enabled });

/** The operator's view, refreshed every 10 s so arrivals and screen staleness stay current. */
export const useMonitorSnapshot = (enabled = true) =>
  useQuery({ queryKey: eventDayKeys.monitor, queryFn: SpctEventDayServices.monitor, refetchInterval: 10_000, staleTime: 0, enabled });

export const useOperationsSummary = (enabled = true) =>
  useQuery({ queryKey: eventDayKeys.operationsSummary, queryFn: () => SpctEventDayServices.operationsSummary(), refetchInterval: 30_000, enabled });
export const useOperations = (p: IOperationListRequest, enabled = true) =>
  useQuery({ queryKey: eventDayKeys.operations(p), queryFn: () => SpctEventDayServices.operations(p), placeholderData: keepPreviousData, enabled });
export const useOperation = (id: string | undefined) =>
  useQuery({ queryKey: eventDayKeys.operation(id ?? ""), queryFn: () => SpctEventDayServices.operation(id!), enabled: !!id, staleTime: 0 });

/** A 401 from the feed: the screen's grant ended (revoked, expired) or it was never paired. */
export const isUnpaired = (error: unknown) => !!error && (error as { status?: number }).status === 401;

/**
 * The venue screen's feed, asked for every `refreshSeconds` (the server's pace), also in a
 * background tab. After a network or server failure it keeps asking, and keeps the last good
 * data; only a 401 stops it.
 */
export const useDisplayFeed = (enabled = true) =>
  useQuery({
    queryKey: eventDayKeys.display,
    queryFn: SpctEventDayServices.displayFeed,
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: false,
    refetchIntervalInBackground: true,
    refetchInterval: (q) => (isUnpaired(q.state.error) ? false : (q.state.data?.refreshSeconds ?? 10) * 1000),
  });
