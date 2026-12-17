import StaffSignIn from "../pages/auth/StaffSignIn";
import type { IRoute } from "../models/common/route.model";
import { staffSignInPath } from "./common/main.route";

/**
 * The staff sign-in page: the rehearsal button locally, otherwise Supabase
 * email sign-in (whose emailed link comes back here) and an authenticator
 * code. A signed-in staff member goes straight on to the dashboard.
 */
export const mainLayoutRoutes: IRoute[] = [
  {
    id: "main_route",
    path: staffSignInPath,
    Component: StaffSignIn,
  },
];
