import useWindowSize from "../common/window.size.hook";
import { useToken } from "../../App";
import {
  buildThemeConfig,
  useThemeStore,
} from "../../store/common/theme.store";
import { colorBgLayout } from "../../styles/common/vars.css";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { nameInitials } from "../../utils/format.utils";
import { filterRoutesByPermission } from "../../utils/route.utils";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { dashboardPath } from "../../routes/common/main.route";
import type { INavBadge, IRoute } from "../../models/common/route.model";
import { useStaffProfile } from "../data/spct/spct.hook";
import { useDuplicateCount } from "../data/spct/spct.staff.hook";
import { useStaffAccess } from "../spct/staff.access.hook";
import { isSpctError, signInErrorMessage } from "../../utils/spct.error.utils";

const isWithin = (pathname: string, path?: string) =>
  !!path && (pathname === path || pathname.startsWith(`${path}/`));

/** "super_administrator" → "Super administrator". */
export const roleLabel = (role: string) => {
  const words = role.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/**
 * The admin shell's state. The staff profile (GET /profile, through the
 * session cookie) decides who is signed in and which sections show; a 401 or
 * 403 sends the visitor to the sign-in page.
 */
export const useProtectedLayoutHook = (navTree: IRoute[]) => {
  const { token } = useToken();
  const {
    siderCollapse,
    siderVisible,
    siderDrawer,
    drawerVisible,
    setDrawerVisible,
    setSiderCollapse,
    setSiderVisible,
    setSiderDrawer,
  } = useThemeStore();
  const windowSize = useWindowSize();
  const { pathname } = useLocation();
  const profile = useStaffProfile();

  // The content pane is the scroller, and it outlives route changes — so a
  // page opened from halfway down another would open halfway down too.
  const contentRef = useRef<HTMLElement>(null);
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // Assigned on the outer Layout so every nested .ant-layout inherits them.
  const themeVars = {
    ...themeTokenVars(token),
    ...assignInlineVars({ [colorBgLayout]: token.colorBgLayout }),
  };

  // Wide: full rail. Tablet: icon rail. Phone: no rail, a drawer instead.
  useEffect(() => {
    setSiderCollapse(windowSize === "md");
    setSiderVisible(windowSize !== "sm");
    setDrawerVisible(windowSize === "sm");
  }, [windowSize, setDrawerVisible, setSiderCollapse, setSiderVisible]);

  const permissions = profile.data?.permissions;
  const allowedTree = useMemo(
    () => (permissions ? filterRoutesByPermission(navTree, permissions) : []),
    [navTree, permissions],
  );

  // A section (or tab) this person can't open sends them to the first one they can.
  let redirectTo: string | undefined;
  if (permissions) {
    const section = navTree.find((r) => isWithin(pathname, r.path));
    const allowed = allowedTree.find((r) => r.key === section?.key);
    if (section && !allowed) redirectTo = allowedTree[0]?.path;
    else if (section && allowed?.children) {
      const tab = section.children?.find((c) => c.label && isWithin(pathname, c.path));
      const tabs = allowed.children.filter((c) => c.label && !c.isNotNav);
      if (tab && !tabs.some((c) => c.key === tab.key)) redirectTo = tabs[0]?.path;
    }
  }

  const error = profile.error;
  const signedOut = isSpctError(error) && (error.status === 401 || error.status === 403);

  return {
    isLoading: profile.isPending,
    signedOut,
    // 401 is simply "not signed in"; a 403 says why the account was refused.
    signedOutReason: signedOut && error.status === 403 ? signInErrorMessage(error) : undefined,
    loadError: !signedOut && error ? error : undefined,
    retry: () => void profile.refetch(),
    noSections: !!permissions && allowedTree.length === 0,
    redirectTo,
    allowedTree,
    token,
    themeVars,
    contentRef,
    windowSize,
    siderCollapse,
    siderVisible,
    siderDrawer,
    drawerVisible,
    openDrawer: () => setSiderDrawer(true),
    closeDrawer: () => setSiderDrawer(false),
  };
};

/** Live counts beside sider entries, keyed by the route's `badge`. */
export const useNavBadgesHook = (): Partial<Record<INavBadge, number>> => {
  const { can } = useStaffAccess();
  const duplicates = useDuplicateCount(can("registrations"));
  return { duplicates: duplicates.data };
};

/** The top bar: who is signed in, and light / dark mode. One event (homecoming-2027), so no event picker. */
export const useProtectedHeaderHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const setTheme = useThemeStore((state) => state.setTheme);
  const { profile } = useStaffAccess();

  // Ant Design's light algorithm is the one with a white base; anything else
  // means the dark algorithm is layered on.
  const isDarkMode = token.colorBgBase !== "#fff";
  const toggleDarkMode = () => {
    const nextDarkMode = !isDarkMode;
    setTheme(buildThemeConfig(nextDarkMode));
    localStorage.setItem("mode", JSON.stringify(nextDarkMode));
  };

  return {
    token,
    fullName: profile?.name ?? "",
    initials: profile ? nameInitials(profile.name) : "",
    position: profile?.roles.map(roleLabel).join(", ") ?? "",
    isDarkMode,
    toggleDarkMode,
    goHome: () => navigate(dashboardPath),
  };
};
