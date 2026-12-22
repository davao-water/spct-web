import { useRoleTemplates } from "../data/spct/spct.admin.hook";
import useWindowSize from "../common/window.size.hook";
import { useStaffAccess } from "./staff.access.hook";
import { orderPermissions, PERMISSION_LABEL } from "../../components/spct/admin/admin.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";

/**
 * Roles & permissions: the global role templates as a read-only matrix. Changing a template is a
 * reviewed database change, never an edit here; people get access by holding one or more roles.
 */
export const useUsersRolesHook = () => {
  const { can } = useStaffAccess();
  const roles = useRoleTemplates(can("users", "settings"));
  const data = roles.data;
  const described = data?.permissions ?? {};
  const label = (code: string) => described[code] ?? PERMISSION_LABEL[code] ?? code;
  const codes = orderPermissions([...new Set([...Object.keys(described), ...(data?.items ?? []).flatMap((r) => r.permissions)])]);
  const templates = data?.items ?? [];

  return {
    isPhone: useWindowSize() === "sm",
    isFirstLoad: roles.isPending,
    error: roles.error ? spctErrorMessage(roles.error, "The roles didn't load.") : undefined,
    refetch: () => void roles.refetch(),
    roles: templates.map((r) => ({
      code: r.code,
      name: r.name,
      privileged: r.privileged,
      needsBatch: r.needsBatch,
      count: r.permissions.length,
      labels: orderPermissions(r.permissions).map(label),
    })),
    rows: codes.map((code) => ({
      code,
      label: label(code),
      allowed: templates.map((r) => (r.permissions as string[]).includes(code)),
    })),
  };
};
