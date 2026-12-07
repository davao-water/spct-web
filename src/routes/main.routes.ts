import { redirect } from "react-router";
import MainLayout from "../layouts/MainLayout";
import type { IRoute } from "../models/common/route.model";
import { appPath, dashboardPath } from "./common/main.route";
import { appUser } from "../keys/token.keys";
import { setStoredToken } from "../utils/auth.storage.utils";

export const mainLayoutRoutes: IRoute[] = [
  {
    // The portal sends users to `${appPath}/auth?token=…`.
    id: "main_route",
    path: `${appPath}/auth`,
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
  },
];
