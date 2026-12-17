import { useCallback } from "react";
import type { SpctPermission } from "../../models/data/spct/spct.staff.response";
import { useStaffProfile } from "../data/spct/spct.hook";

/**
 * The signed-in staff member and what they may do. Hiding a button is only a
 * courtesy: the server checks every request again.
 */
export const useStaffAccess = () => {
  const profile = useStaffProfile();
  const permissions = profile.data?.permissions;
  const can = useCallback(
    (...any: SpctPermission[]) => !!permissions && any.some((p) => permissions.includes(p)),
    [permissions],
  );
  return { profile: profile.data, can };
};
