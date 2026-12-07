import { createBrowserRouter } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  buildThemeConfig,
  useThemeStore,
} from "../../store/common/theme.store";
import { useAccountStore } from "../../store/data/account/account.store";
import { protectedLayoutRoutes } from "../../routes/protected.route";
import { mainLayoutRoutes } from "../../routes/main.routes";
import { publicRoutes } from "../../routes/public.routes";
import { adminPath, appPath } from "../../routes/common/main.route";
import AccountServices from "../../services/data/account.services";
import type { IRequest } from "../../models/common/request.model";
import type { IAccountResponse } from "../../models/data/account/account.response";
import {
  captureTokenFromUrl,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
} from "../../utils/auth.storage.utils";
import { useLayoutEffect, useMemo, useState } from "react";

/** A refused token: the stored session is cleared. */
const TOKEN_REFUSED = new Set([401, 403]);

export const useViewHook = () => {
  const setTheme = useThemeStore((state) => state.setTheme);
  const setUserDetails = useAccountStore((state) => state.setUserDetails);

  // Before anything renders: a ?token= from the portal is stored and taken out
  // of the address bar (no reload). Done in the initializer rather than an
  // effect, so the very first render already knows whether someone is signed
  // in.
  const [token] = useState(() => {
    captureTokenFromUrl();
    return getStoredToken();
  });

  // The account saved last time shows at once; /me refreshes it.
  useLayoutEffect(() => {
    const user = getStoredUser();
    if (user) setUserDetails(user);
  }, [setUserDetails]);

  const meEnabled = !!token;

  // Who is signed in, fetched while the loading screen is up. What it returns
  // — the account, and the token it carries — is saved to localStorage.
  const meQuery = useQuery({
    queryKey: ["get-me"],
    enabled: meEnabled,
    refetchOnWindowFocus: false,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await AccountServices.getMeWithStatus({
        config: { signal },
      } as IRequest);
      if (response.status === 200 && response.data) {
        const account = response.data as IAccountResponse;
        setUserDetails(account);
        setStoredUser(account);
        if (account.tokenInfo?.token) setStoredToken(account.tokenInfo.token);
        return account;
      }
      // The server refused the token: drop the stale session. Any other
      // failure (server error, offline) keeps the session and the account
      // saved last time.
      if (TOKEN_REFUSED.has(response.status)) clearStoredAuth();
      throw new Error(`Account /me answered ${response.status}.`);
    },
  });

  // Held on the loading screen until we know who is signed in. A failed /me
  // ends the wait too — the saved account, if any, takes it from there.
  const isResolving = meEnabled && meQuery.isLoading;

  // Built only once /me is settled, so the first screen already shows the
  // signed-in account.
  const routes = useMemo(
    () =>
      isResolving
        ? null
        : createBrowserRouter([...mainLayoutRoutes, ...protectedLayoutRoutes, ...publicRoutes]),
    [isResolving],
  );

  // Rehydrate the persisted light/dark mode.
  useLayoutEffect(() => {
    const mode = localStorage.getItem("mode");
    const isDarkMode: boolean = mode ? JSON.parse(mode) : false;
    setTheme(buildThemeConfig(isDarkMode));
  }, [setTheme]);

  // The splash is the staff app's start-up moment; alumni opening the
  // public site go straight to the page.
  const [showSplash] = useState(() => {
    const path = window.location.pathname;
    return path.startsWith(adminPath) || path.startsWith(`${appPath}/auth`);
  });

  return { routes, isResolving, showSplash };
};
