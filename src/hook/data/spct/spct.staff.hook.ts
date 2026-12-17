import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SpctStaffAuthServices } from "../../../services/data/spct/spct.staff.auth.services";
import { SpctStaffServices } from "../../../services/data/spct/spct.staff.services";
import { newIdempotencyKey } from "../../../utils/spct.http.utils";
import { isSpctError } from "../../../utils/spct.error.utils";
import { spctKeys } from "./spct.hook";

/** The Supabase side of staff sign-in. Not under "spct-staff": it belongs to the device, not the event session. */
const authKeys = {
  email: ["spct-auth", "email"] as const,
  mfa: ["spct-auth", "mfa"] as const,
};

/** The Supabase login on this device, if a sign-in link was opened. */
export const useStaffLoginEmail = (enabled: boolean) =>
  useQuery({ queryKey: authKeys.email, queryFn: SpctStaffAuthServices.signedInEmail, enabled, staleTime: Infinity });

/**
 * The second sign-in step. A query rather than an effect so it runs once: starting an
 * authenticator set-up twice would leave a stray factor behind.
 */
export const useStaffMfaStep = (enabled: boolean) =>
  useQuery({
    queryKey: authKeys.mfa,
    queryFn: SpctStaffAuthServices.mfaStep,
    enabled,
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

export const useSendStaffLink = () => useMutation({ mutationFn: SpctStaffAuthServices.sendSignInLink });

export const useVerifyStaffCode = () =>
  useMutation({ mutationFn: (v: { factorId: string; code: string }) => SpctStaffAuthServices.verifyCode(v.factorId, v.code) });

/** Signed in again: the profile is read afresh and the device's sign-in steps are forgotten. */
const useAfterSignIn = () => {
  const client = useQueryClient();
  return async () => {
    client.removeQueries({ queryKey: ["spct-auth"] });
    await client.invalidateQueries({ queryKey: spctKeys.profile });
  };
};

/**
 * Exchanges the Supabase access token (after MFA) for the staff session cookie. A dropped
 * connection is retried once with the same Idempotency-Key, so the login happens once.
 */
export const useStaffSessionExchange = () => {
  const afterSignIn = useAfterSignIn();
  return useMutation({
    mutationFn: async () => {
      const token = await SpctStaffAuthServices.accessToken();
      const key = newIdempotencyKey();
      try {
        return await SpctStaffServices.login(token, key);
      } catch (error) {
        if (isSpctError(error) && error.code === "network") return SpctStaffServices.login(token, key);
        throw error;
      }
    },
    onSuccess: afterSignIn,
  });
};

/** Drops the Supabase login on this device, to start sign-in again with another account. */
export const useStaffSignInRestart = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => SpctStaffAuthServices.signOut(),
    onSettled: () => client.removeQueries({ queryKey: ["spct-auth"] }),
  });
};

/** Local PGlite rehearsal only. */
export const useRehearsalLogin = () => {
  const afterSignIn = useAfterSignIn();
  return useMutation({ mutationFn: SpctStaffServices.rehearsalLogin, onSuccess: afterSignIn });
};

/** Signs out of the event and of Supabase; the server forgets the session even if this device can't be reached later. */
export const useStaffLogout = () => {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // A session the server already dropped is still a successful log out here.
      await SpctStaffServices.logout().catch(() => undefined);
      await SpctStaffAuthServices.signOut().catch(() => undefined);
      client.removeQueries({ queryKey: spctKeys.staff });
      client.removeQueries({ queryKey: ["spct-auth"] });
    },
  });
};

/** The check-in desk's name search: nothing is fetched until something is typed. */
export const useAttendeeSearch = (q: string) => {
  const request = { page: 1, pageSize: 10, q, sort: "name", direction: "asc" } as const;
  return useQuery({
    queryKey: spctKeys.attendees(request),
    queryFn: () => SpctStaffServices.attendees(request),
    enabled: q.length >= 2,
  });
};

/** Pending duplicate pairs, for the sider badge. Off for staff who can't open the list. */
export const useDuplicateCount = (enabled: boolean) =>
  useQuery({
    queryKey: spctKeys.duplicates,
    queryFn: SpctStaffServices.duplicates,
    enabled,
    select: (page) => page.total,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
