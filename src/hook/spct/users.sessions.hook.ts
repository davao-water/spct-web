import { useDeferredValue, useState } from "react";
import { message } from "antd";
import { useToken } from "../../App";
import type { ISessionListRequest } from "../../models/data/spct/spct.admin.request";
import type { IStaffSession } from "../../models/data/spct/spct.admin.response";
import { SpctAdminServices } from "../../services/data/spct/spct.admin.services";
import { useAdminMutation, useEndOwnSession, useStaffSessions } from "../data/spct/spct.admin.hook";
import { useAccountLogoutHook } from "../account/account.logout.hook";
import useWindowSize from "../common/window.size.hook";
import { useWriteKey } from "../common/write.key.hook";
import { useStaffAccess } from "./staff.access.hook";
import { adminErrorMessage, SESSION_PILL } from "../../components/spct/admin/admin.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";
import { themeTokenVars } from "../../utils/theme.vars.utils";

type Filter = NonNullable<ISessionListRequest["status"]> | "all";
type PageSize = ISessionListRequest["pageSize"];

const FILTERS: Filter[] = ["open", "active", "idle", "expired", "revoked", "all"];
const FILTER_LABEL: Record<Filter, string> = {
  open: "Signed in (active or idle)",
  active: SESSION_PILL.active.label,
  idle: SESSION_PILL.idle.label,
  expired: SESSION_PILL.expired.label,
  revoked: SESSION_PILL.revoked.label,
  all: "All sessions",
};

/**
 * Sessions: staff sign-ins to this event, newest activity first. Ending one signs that browser out
 * on its next request. Ending your own signs this browser out at once, so it is confirmed first and
 * then this browser leaves for the sign-in page.
 */
export const useUsersSessionsHook = () => {
  const { token } = useToken();
  const { can } = useStaffAccess();
  const [filter, setFilter] = useState<Filter>("open");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [ending, setEnding] = useState<IStaffSession>();
  const [error, setError] = useState<string>();
  const send = useWriteKey();
  const logout = useAccountLogoutHook();

  const request: ISessionListRequest = { page, pageSize, ...(filter !== "all" ? { status: filter } : {}), ...(q ? { q } : {}) };
  const list = useStaffSessions(request, can("users"));
  const write = (v: { id: string; version: number }) => send(v, (key) => SpctAdminServices.endSession(v.id, v.version, key));
  const endOther = useAdminMutation(write);
  const endOwn = useEndOwnSession(write);

  const close = () => {
    setEnding(undefined);
    setError(undefined);
  };

  return {
    themeVars: themeTokenVars(token),
    isPhone: useWindowSize() === "sm",
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    loadError: list.error ? spctErrorMessage(list.error, "The sessions didn't load.") : undefined,
    refetch: () => void list.refetch(),
    rows: list.data?.items ?? [],
    total: list.data?.total ?? 0,
    page,
    pageSize,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 1 : p);
      setPageSize(size as PageSize);
    },
    filter,
    filterOptions: FILTERS.map((f) => ({ value: f, label: FILTER_LABEL[f] })),
    setFilter: (f: Filter) => {
      setFilter(f);
      setPage(1);
    },
    search,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    isFiltered: !!search.trim() || filter !== "open",
    clear: () => {
      setSearch("");
      setFilter("open");
      setPage(1);
    },
    canEnd: (s: IStaffSession) => s.status === "active" || s.status === "idle",

    ending,
    error,
    isEnding: endOther.isPending || endOwn.isPending || logout.isPending,
    open: (s: IStaffSession) => {
      setError(undefined);
      setEnding(s);
    },
    close,
    confirm: () => {
      if (!ending) return;
      setError(undefined);
      const v = { id: ending.id, version: ending.version };
      const failed = (e: unknown) => setError(adminErrorMessage(e, "Couldn't end that session. Try again."));
      if (ending.current) {
        // The server has already signed this browser out; finish the job (Supabase login, stores) and leave.
        endOwn.mutate(v, { onSuccess: () => logout.handleLogout(), onError: failed });
        return;
      }
      endOther.mutate(v, {
        onSuccess: () => {
          void message.success(`${ending.name}'s session ended. That browser is signed out on its next request.`);
          close();
        },
        onError: failed,
      });
    },
  };
};
