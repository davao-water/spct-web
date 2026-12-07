import ProtectedLayout from "../layouts/ProtectedLayout";

import type { IRoute } from "../models/common/route.model";
import ErrorView from "../pages/Error/ErrorView";

import { addCrumbsToRoutes, buildFullPaths } from "../utils/route.utils";
import { protectedViewsRoutes } from "./protected.view.routes";
import { adminPath } from "./common/main.route";

export const protectedLayoutRoutes: IRoute[] = [
  {
    id: "protected_route",
    path: adminPath,
    Component: ProtectedLayout,
    // Open to everyone for now: there is no sign-in gate. A portal token, when
    // one arrives, still loads the account (see view.hook).
    children: addCrumbsToRoutes(buildFullPaths(protectedViewsRoutes)),
  },
  {
    // An unknown staff address keeps the staff error page; without this the
    // public site's /spct/alumni/* would catch it.
    key: "admin-*",
    path: `${adminPath}/*`,
    label: "Error",
    Component: ErrorView,
  },
  {
    key: "*",
    path: "*",
    label: "Error",
    Component: ErrorView,
  },
];
