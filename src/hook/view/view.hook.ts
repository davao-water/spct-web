import { createBrowserRouter } from "react-router";
import {
  buildThemeConfig,
  useThemeStore,
} from "../../store/common/theme.store";
import { protectedLayoutRoutes } from "../../routes/protected.route";
import { mainLayoutRoutes } from "../../routes/main.routes";
import { publicRoutes } from "../../routes/public.routes";
import { useLayoutEffect, useState } from "react";

/**
 * Builds the router once. Who is signed in to the staff app is no longer
 * settled here: ProtectedLayout and the staff sign-in page read the staff
 * profile (GET /profile, through the gateway's session cookie) themselves, so
 * the public site never waits on it.
 */
export const useViewHook = () => {
  const setTheme = useThemeStore((state) => state.setTheme);

  const [routes] = useState(() =>
    createBrowserRouter([...mainLayoutRoutes, ...protectedLayoutRoutes, ...publicRoutes]),
  );

  // Rehydrate the persisted light/dark mode.
  useLayoutEffect(() => {
    const mode = localStorage.getItem("mode");
    const isDarkMode: boolean = mode ? JSON.parse(mode) : false;
    setTheme(buildThemeConfig(isDarkMode));
  }, [setTheme]);

  return { routes, isResolving: false };
};
