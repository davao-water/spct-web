import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ISessionListRequest, IStaffListRequest } from "../../../models/data/spct/spct.admin.request";
import { SpctAdminServices } from "../../../services/data/spct/spct.admin.services";
import { spctKeys } from "./spct.hook";

/** Staff keys sit under "spct-staff", so logout drops them with every other staff read. */
export const adminKeys = {
  staff: (p: IStaffListRequest) => ["spct-staff", "admin-staff", p] as const,
  roles: ["spct-staff", "admin-roles"] as const,
  sessions: (p: ISessionListRequest) => ["spct-staff", "admin-sessions", p] as const,
  profile: ["spct-staff", "admin-profile"] as const,
};

export const useStaffList = (p: IStaffListRequest, enabled = true) =>
  useQuery({ queryKey: adminKeys.staff(p), queryFn: () => SpctAdminServices.staff(p), placeholderData: keepPreviousData, enabled });

/** The role templates are global and change only by migration, so they are kept a while. */
export const useRoleTemplates = (enabled = true) =>
  useQuery({ queryKey: adminKeys.roles, queryFn: SpctAdminServices.roles, staleTime: 10 * 60_000, enabled });

export const useStaffSessions = (p: ISessionListRequest, enabled = true) =>
  useQuery({ queryKey: adminKeys.sessions(p), queryFn: () => SpctAdminServices.sessions(p), placeholderData: keepPreviousData, enabled });

export const useProfileDetails = (enabled = true) =>
  useQuery({ queryKey: adminKeys.profile, queryFn: SpctAdminServices.profileDetails, enabled });

/**
 * A user-management or profile write. Afterwards the team, the sessions, My profile and the signed-in
 * profile (the header's name, and permissions if your own roles changed) are read again.
 */
export function useAdminMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      for (const area of ["admin-staff", "admin-sessions", "admin-profile"]) {
        void client.invalidateQueries({ queryKey: ["spct-staff", area] });
      }
      void client.invalidateQueries({ queryKey: spctKeys.profile, exact: true });
    },
  });
}

/**
 * Ending this browser's own session: nothing is read again, because every staff read would now be
 * refused; the caller signs the browser out instead.
 */
export const useEndOwnSession = <TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) => useMutation({ mutationFn: fn });
