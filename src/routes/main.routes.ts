import { redirect } from "react-router";
import MainLayout from "../layouts/MainLayout";
import StaffSignIn from "../pages/auth/StaffSignIn";
import type { IRoute } from "../models/common/route.model";
import { dashboardPath, staffSignInPath } from "./common/main.route";
import { appUser } from "../keys/token.keys";
import { setStoredToken } from "../utils/auth.storage.utils";
import StaffAuthServices from "../services/data/auth/staff.auth.services";
import { useAccountStore } from "../store/data/account/account.store";

/** The portal's hand-over: `${staffSignInPath}?token=…` lands here. */
const portalAuthRoute: IRoute = {
  id: "main_route",
  path: staffSignInPath,
  Component: MainLayout,
  // The ?token= is taken at start-up, before the router exists (see
  // view.hook), so normally this only forwards to the dashboard. A token
  // that still arrives here is stored and the app restarts with it, so /me
  // loads the account behind the loading screen.
  loader: ({ request }) => {
    const token = new URL(request.url).searchParams.get("token");
    if (token) {
      setStoredToken(token);
      window.localStorage.removeItem(appUser);
      window.location.replace(dashboardPath);
      return null;
    }
    return redirect(dashboardPath);
  },
};

/**
 * With Supabase: the staff email sign-in page, where the emailed link comes
 * back to. The session in that link is read at start-up (view.hook), so a
 * signed-in staff member goes straight on to the dashboard.
 */
const emailAuthRoute: IRoute = {
  id: "main_route",
  path: staffSignInPath,
  Component: StaffSignIn,
  loader: () => (useAccountStore.getState().userDetails ? redirect(dashboardPath) : null),
};

export const mainLayoutRoutes: IRoute[] = [
  StaffAuthServices.usesEmailSignIn ? emailAuthRoute : portalAuthRoute,
];
