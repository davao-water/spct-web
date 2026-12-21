import { useState } from "react";
import { useNavigate } from "react-router";
import { useToken } from "../../App";
import { usersRolesPath, usersSessionsPath, usersTeamPath } from "../../routes/common/main.route";
import { useRoleTemplates, useStaffList, useStaffSessions } from "../data/spct/spct.admin.hook";
import { useStaffAccess } from "./staff.access.hook";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

/** The head of every User management tab: four counts that open the tab they count, and Invite. */
export const useUsersTopHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const { can } = useStaffAccess();
  const allowed = can("users");
  const team = useStaffList({ page: 1, pageSize: 10 }, allowed);
  const roles = useRoleTemplates(allowed);
  const sessions = useStaffSessions({ status: "open", page: 1, pageSize: 10 }, allowed);
  const [inviting, setInviting] = useState(false);

  const c = team.data?.counts;
  const people = c ? c.invited + c.active + c.locked + c.disabled : undefined;
  const value = (n: number | undefined) => (n === undefined ? "—" : String(n));
  const failed = team.error ?? roles.error ?? sessions.error;

  return {
    themeVars: themeTokenVars(token),
    error: failed ? spctErrorMessage(failed, "Some of the counts didn't load.") : undefined,
    retry: () => {
      void team.refetch();
      void roles.refetch();
      void sessions.refetch();
    },
    metrics: [
      {
        key: "users",
        title: "Committee users",
        value: value(people),
        foot: c ? `${c.active} active · ${c.invited} invited` : "Everyone with a role here",
        go: () => navigate(usersTeamPath),
      },
      { key: "roles", title: "Roles", value: value(roles.data?.total), foot: "Review permissions", go: () => navigate(usersRolesPath) },
      { key: "sessions", title: "Sessions", value: value(sessions.data?.total), foot: "Signed in now", go: () => navigate(usersSessionsPath) },
      { key: "locked", title: "Locked", value: value(c?.locked), foot: "Review access", go: () => navigate(`${usersTeamPath}?status=locked`) },
    ],
    inviting,
    invite: () => setInviting(true),
    closeInvite: () => setInviting(false),
  };
};
