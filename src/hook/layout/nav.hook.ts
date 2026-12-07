import { createContext, useContext } from "react";
import { useLocation } from "react-router";
import type { IRoute } from "../../models/common/route.model";

/**
 * The nav tree, handed down by ProtectedLayout. Pages can't import
 * `routes/nav.tree` themselves — it imports every page, so that would be a
 * circular import — so they read it from here.
 */
export const NavTreeContext = createContext<IRoute[]>([]);

const isWithin = (pathname: string, path?: string) =>
  !!path && (pathname === path || pathname.startsWith(`${path}/`));

/**
 * The sider entry the current URL belongs to, and its pages as tabs. A tab is
 * a child with a label that isn't hidden from navigation.
 */
export const useCurrentSection = () => {
  const navTree = useContext(NavTreeContext);
  const { pathname } = useLocation();

  const section = navTree.find((route) => isWithin(pathname, route.path));
  const tabs =
    section?.children?.filter((child) => child.label && child.path && !child.isNotNav) ?? [];
  const activeTab = tabs.find((tab) => isWithin(pathname, tab.path));

  return { navTree, section, tabs, activeTab };
};
