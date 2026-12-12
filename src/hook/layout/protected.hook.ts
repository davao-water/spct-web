import useWindowSize from "../common/window.size.hook";
import { useToken } from "../../App";
import {
  buildThemeConfig,
  useThemeStore,
} from "../../store/common/theme.store";
import { useAccountStore } from "../../store/data/account/account.store";
import StaffAuthServices from "../../services/data/auth/staff.auth.services";
import { colorBgLayout } from "../../styles/common/vars.css";
import { themeTokenVars } from "../../utils/theme.vars.utils";
import { getEmployeeImageSRCByEmpID } from "../../utils/employee.image.utils";
import {
  accountFullName,
  accountInitials,
  toDisplayCase,
} from "../../utils/name.utils";
import { assignInlineVars } from "@vanilla-extract/dynamic";
import { useEffect, useRef, useState, type RefObject } from "react";
import { useLocation, useNavigate } from "react-router";
import type { InputRef } from "antd";
import { dashboardPath, eventsPath } from "../../routes/common/main.route";
import type { INavBadge } from "../../models/common/route.model";
import { useCurrentEventHook } from "../event/current.event.hook";
import { usePaymentQueue } from "../data/payment/payment.hook";
import {
  useMarkNotificationsRead,
  useNotifications,
} from "../data/notification/notification.hook";

export const useProtectedLayoutHook = () => {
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
  const userDetails = useAccountStore((state) => state.userDetails);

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

  return {
    // With email sign-in the staff app needs a signed-in team member; the
    // portal set-up keeps its open pages.
    needsSignIn: StaffAuthServices.usesEmailSignIn && !userDetails,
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
  const { eventId } = useCurrentEventHook();
  const queue = usePaymentQueue(eventId == null ? null : { eventId });
  return { paymentsToVerify: queue.data?.counts.all };
};

/** Ctrl+K (⌘K on a Mac) jumps to the global search, as the hint says. */
const useSearchShortcut = (inputRef: RefObject<InputRef | null>) => {
  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((isMac ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus({ cursor: "all" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inputRef, isMac]);

  return isMac ? "⌘K" : "Ctrl K";
};

/**
 * The top bar: who is signed in, which event is open, the global search,
 * notifications and light / dark mode.
 */
export const useProtectedHeaderHook = () => {
  const { token } = useToken();
  const navigate = useNavigate();
  const userDetails = useAccountStore((state) => state.userDetails);
  const setTheme = useThemeStore((state) => state.setTheme);
  const current = useCurrentEventHook();

  // Ant Design's light algorithm is the one with a white base; anything else
  // means the dark algorithm is layered on.
  const isDarkMode = token.colorBgBase !== "#fff";
  const toggleDarkMode = () => {
    const nextDarkMode = !isDarkMode;
    setTheme(buildThemeConfig(nextDarkMode));
    localStorage.setItem("mode", JSON.stringify(nextDarkMode));
  };

  // Registrant search lives on the dashboard's table until the Registrants
  // screen is built; the dashboard reads `?q=`.
  const searchRef = useRef<InputRef>(null);
  const [search, setSearch] = useState("");
  const searchHint = useSearchShortcut(searchRef);
  const submitSearch = () => {
    const query = search.trim();
    navigate(query ? `${dashboardPath}?q=${encodeURIComponent(query)}` : dashboardPath);
    searchRef.current?.blur();
  };

  const notifications = useNotifications();
  const markRead = useMarkNotificationsRead();
  const unread = notifications.data?.filter((n) => !n.read).length ?? 0;

  return {
    token,
    fullName: accountFullName(userDetails),
    initials: accountInitials(userDetails),
    position: toDisplayCase(userDetails?.position),
    // The signed-in employee's photo from HR 201; initials show without one.
    profileImageSrc: getEmployeeImageSRCByEmpID(userDetails?.empId),
    isDarkMode,
    toggleDarkMode,
    goHome: () => navigate(dashboardPath),
    events: current.events,
    event: current.event,
    selectEvent: current.selectEvent,
    manageEvents: () => navigate(eventsPath),
    searchRef,
    search,
    setSearch,
    searchHint,
    submitSearch,
    notifications: notifications.data ?? [],
    unread,
    // Opening the list counts as reading it.
    onNotificationsOpen: (open: boolean) => {
      if (open && unread > 0) markRead.mutate();
    },
  };
};
