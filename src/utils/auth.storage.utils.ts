import type { IAccountResponse } from "../models/data/account/account.response";
import { appToken, appUser } from "../keys/token.keys";
import { dashboardPath } from "../routes/common/main.route";

// The signed-in user lives in localStorage: the bearer token and the account
// /me returned. Every reader goes through here, so the http client, the route
// guard and logout agree on where it is.

const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const getStoredToken = (): string | null => read(appToken) || null;

export const setStoredToken = (token: string) =>
  window.localStorage.setItem(appToken, token);

export const getStoredUser = (): IAccountResponse | undefined => {
  const raw = read(appUser);
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as IAccountResponse;
  } catch {
    return undefined;
  }
};

export const setStoredUser = (user: IAccountResponse) =>
  window.localStorage.setItem(appUser, JSON.stringify(user));

/** Signs the user out of this browser. */
export const clearStoredAuth = () => {
  window.localStorage.removeItem(appToken);
  window.localStorage.removeItem(appUser);
};

/**
 * The portal hands over the token as ?token=…, usually on /auth. It is stored
 * and taken out of the address bar without a reload; /auth itself lands on the
 * dashboard. A new token may be someone else's, so the stored account goes
 * with the old one — /me fetches the right one.
 */
export const captureTokenFromUrl = () => {
  const url = new URL(window.location.href);
  const token = url.searchParams.get("token");
  if (!token) return;
  setStoredToken(token);
  window.localStorage.removeItem(appUser);
  url.searchParams.delete("token");
  const path = url.pathname.replace(/\/+$/, "").endsWith("/auth")
    ? dashboardPath
    : `${url.pathname}${url.search}`;
  window.history.replaceState(null, "", path);
};
