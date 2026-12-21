import { useDeferredValue, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import type { IStaffListRequest } from "../../models/data/spct/spct.admin.request";
import type { IStaffMember, StaffState } from "../../models/data/spct/spct.admin.response";
import { useRoleTemplates, useStaffList } from "../data/spct/spct.admin.hook";
import useWindowSize from "../common/window.size.hook";
import { useStaffAccess } from "./staff.access.hook";
import { STAFF_PILL, STAFF_STATES } from "../../components/spct/admin/admin.utils";
import { spctErrorMessage } from "../../utils/spct.error.utils";

type Sort = NonNullable<IStaffListRequest["sort"]>;
type PageSize = IStaffListRequest["pageSize"];

/** Users: everyone with a role here and everyone invited from here, filtered by `?status=`. */
export const useUsersTeamHook = () => {
  const [params, setParams] = useSearchParams();
  const { can } = useStaffAccess();
  const asked = params.get("status") as StaffState | null;
  const status = asked && STAFF_STATES.includes(asked) ? asked : undefined;
  const [role, setRole] = useState<string>();
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [sort, setSort] = useState<{ by: Sort; direction: "asc" | "desc" }>({ by: "name", direction: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(20);
  const [openedId, setOpenedId] = useState<string>();
  // The row as first opened, until a refetch brings its newer copy (or if it leaves the page).
  const snapshot = useRef<IStaffMember | undefined>(undefined);
  const isPhone = useWindowSize() === "sm";

  const request: IStaffListRequest = {
    page,
    pageSize,
    sort: sort.by,
    direction: sort.direction,
    ...(status ? { status } : {}),
    ...(role ? { role } : {}),
    ...(q ? { q } : {}),
  };
  const list = useStaffList(request, can("users"));
  const roles = useRoleTemplates(can("users"));
  const counts = list.data?.counts;
  const all = counts ? counts.invited + counts.active + counts.locked + counts.disabled : undefined;
  const rows = list.data?.items ?? [];

  const fresh = openedId ? rows.find((r) => r.id === openedId) : undefined;
  if (fresh) snapshot.current = fresh;
  const opened = openedId ? (fresh ?? snapshot.current) : undefined;

  const setStatus = (s: StaffState | "all") => {
    setParams(s === "all" ? {} : { status: s }, { replace: true });
    setPage(1);
  };

  return {
    isPhone,
    isFirstLoad: list.isPending,
    isFetching: list.isFetching,
    error: list.error ? spctErrorMessage(list.error, "The team didn't load.") : undefined,
    refetch: () => void list.refetch(),
    rows,
    total: list.data?.total ?? 0,
    page,
    pageSize,
    onPage: (p: number, size: number) => {
      setPage(size !== pageSize ? 1 : p);
      setPageSize(size as PageSize);
    },
    sort,
    onSort: (by: Sort | undefined, order: "ascend" | "descend" | null | undefined) => {
      setSort(by && order ? { by, direction: order === "descend" ? "desc" : "asc" } : { by: "name", direction: "asc" });
      setPage(1);
    },
    status: (status ?? "all") as StaffState | "all",
    statusOptions: [
      { value: "all" as const, label: all === undefined ? "All statuses" : `All statuses (${all})` },
      ...STAFF_STATES.map((s) => ({ value: s, label: counts ? `${STAFF_PILL[s].label} (${counts[s]})` : STAFF_PILL[s].label })),
    ],
    setStatus,
    role: role ?? "all",
    roleOptions: [
      { value: "all", label: "All roles" },
      { value: "none", label: "No role here yet" },
      ...(roles.data?.items ?? []).map((r) => ({ value: r.code, label: r.name })),
    ],
    setRole: (v: string) => {
      setRole(v === "all" ? undefined : v);
      setPage(1);
    },
    search,
    setSearch: (v: string) => {
      setSearch(v);
      setPage(1);
    },
    isFiltered: !!search.trim() || !!status || !!role,
    clear: () => {
      setSearch("");
      setRole(undefined);
      setStatus("all");
    },
    opened,
    open: (row: IStaffMember) => {
      snapshot.current = row;
      setOpenedId(row.id);
    },
    close: () => setOpenedId(undefined),
  };
};
