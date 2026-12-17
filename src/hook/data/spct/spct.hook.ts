import { keepPreviousData, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ICodeRequest, IRegistrationRequest, IVerifyRequest } from "../../../models/data/spct/spct.public.request";
import type { IAttendeeListRequest } from "../../../models/data/spct/spct.staff.request";
import { SpctPublicServices } from "../../../services/data/spct/spct.public.services";
import { SpctStaffServices } from "../../../services/data/spct/spct.staff.services";
import { ensureGatewaySession } from "../../../utils/spct.http.utils";

/** Query keys for the v2 API. Staff keys sit under "spct-staff" so logout can drop them all at once. */
export const spctKeys = {
  gateway: ["spct", "gateway"] as const,
  event: ["spct", "event"] as const,
  batches: ["spct", "batches"] as const,
  mine: ["spct", "mine"] as const,
  pass: (id: string) => ["spct", "mine", "pass", id] as const,
  staff: ["spct-staff"] as const,
  profile: ["spct-staff", "profile"] as const,
  dashboard: ["spct-staff", "dashboard"] as const,
  attendees: (p: IAttendeeListRequest) => ["spct-staff", "attendees", p] as const,
  attendee: (id: string) => ["spct-staff", "attendee", id] as const,
  duplicates: ["spct-staff", "duplicates"] as const,
  stations: ["spct-staff", "stations"] as const,
  arrivals: (stationId?: string) => ["spct-staff", "arrivals", stationId ?? "all"] as const,
  mail: ["spct-staff", "mail"] as const,
};

export const useGatewaySession = () => useQuery({ queryKey: spctKeys.gateway, queryFn: ensureGatewaySession, staleTime: Infinity });
export const useEventHome = () => useQuery({ queryKey: spctKeys.event, queryFn: SpctPublicServices.eventHome });
export const useBatchTotals = () => useQuery({ queryKey: spctKeys.batches, queryFn: SpctPublicServices.batchTotals });

/** The organizer's group; a 401 means "not signed in", shown as the sign-in form rather than an error. */
export const useMyRegistration = () => useQuery({ queryKey: spctKeys.mine, queryFn: SpctPublicServices.mine, retry: false });
export const useMyPass = (id: string | undefined) =>
  useQuery({ queryKey: spctKeys.pass(id ?? ""), queryFn: () => SpctPublicServices.pass(id!), enabled: !!id, staleTime: 0, gcTime: 0 });

export const useStaffProfile = () => useQuery({ queryKey: spctKeys.profile, queryFn: SpctStaffServices.profile, retry: false });
export const useSpctDashboard = () =>
  useQuery({ queryKey: spctKeys.dashboard, queryFn: SpctStaffServices.dashboard, refetchInterval: 5000, refetchIntervalInBackground: false });
export const useAttendees = (p: IAttendeeListRequest) =>
  useQuery({ queryKey: spctKeys.attendees(p), queryFn: () => SpctStaffServices.attendees(p), placeholderData: keepPreviousData });
export const useAttendee = (id: string | undefined) =>
  useQuery({ queryKey: spctKeys.attendee(id ?? ""), queryFn: () => SpctStaffServices.attendee(id!), enabled: !!id });
export const useDuplicates = () => useQuery({ queryKey: spctKeys.duplicates, queryFn: SpctStaffServices.duplicates });
export const useStations = () => useQuery({ queryKey: spctKeys.stations, queryFn: SpctStaffServices.stations, staleTime: 5 * 60_000 });
export const useArrivals = (stationId?: string) =>
  useQuery({
    queryKey: spctKeys.arrivals(stationId),
    queryFn: () => SpctStaffServices.arrivals({ page: 1, pageSize: 20, stationId }),
    refetchInterval: 5000,
    refetchIntervalInBackground: false,
  });
export const useCapturedMail = (enabled: boolean) =>
  useQuery({ queryKey: spctKeys.mail, queryFn: SpctStaffServices.capturedMail, enabled, refetchInterval: 5000 });

/** Any staff write: afterwards every staff read and the public counts are fetched again. */
export function useStaffMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      void client.invalidateQueries({ queryKey: spctKeys.staff });
      void client.invalidateQueries({ queryKey: spctKeys.batches });
    },
  });
}

/** An organizer write on My Registration. */
export function useMineMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => void client.invalidateQueries({ queryKey: spctKeys.mine }),
  });
}

// ─── Public writes ───────────────────────────────────────────────────────────
// Each takes the caller's Idempotency-Key: the caller keeps it while retrying the same write.

export const useRegister = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: IRegistrationRequest; key: string }) => SpctPublicServices.register(body, key),
    onSuccess: () => void client.invalidateQueries({ queryKey: spctKeys.batches }),
  });
};

export const useRequestCode = () =>
  useMutation({
    mutationFn: ({ body, key }: { body: ICodeRequest; key: string }) => SpctPublicServices.requestCode(body, key),
  });

/** A right code signs this browser in to the group: My Registration is read again. */
export const useVerifyCode = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ body, key }: { body: IVerifyRequest; key: string }) => SpctPublicServices.verifyCode(body, key),
    onSuccess: () => client.invalidateQueries({ queryKey: spctKeys.mine }),
  });
};

/** Signs the organizer out; My Registration then answers 401 and shows the sign-in form. */
export const usePublicLogout = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: SpctPublicServices.logout,
    // Reset, not just refetch: the signed-out page must not keep showing the group.
    onSettled: () => client.resetQueries({ queryKey: spctKeys.mine }),
  });
};

/** Every listed person's pass at once (passes step, printing). Tokens are never cached. */
export const useMyPasses = (ids: string[], enabled = true) =>
  useQueries({
    queries: ids.map((id) => ({
      queryKey: spctKeys.pass(id),
      queryFn: () => SpctPublicServices.pass(id),
      enabled,
      staleTime: 0,
      gcTime: 0,
    })),
  });
