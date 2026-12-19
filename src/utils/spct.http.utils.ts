import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ISpctError } from "../models/data/spct/spct.common.model";

/** Which event the site serves. The gateway resolves the slug on every request. */
export const EVENT_SLUG = import.meta.env.VITE_SPCT_EVENT_SLUG ?? "homecoming-2027";

/**
 * The v2 API: same origin, through the gateway at /api/v1. Sessions are HttpOnly cookies the
 * gateway sets; the browser never sees a token. Writes carry the CSRF token from /session and an
 * Idempotency-Key. A failed request rejects with the API's error body ({code, message, requestId, fields}).
 */
export const spctApi = axios.create({ baseURL: `/api/v1/events/${EVENT_SLUG}`, withCredentials: true });

interface IBootstrap {
  csrfToken: string;
  /** Local PGlite rehearsal: the staff sign-in is the rehearsal button, not Supabase Auth. */
  rehearsal: boolean;
}

let bootstrap: Promise<IBootstrap> | undefined;

/** The guest session and its CSRF token, fetched once per page load. */
export const ensureGatewaySession = (): Promise<IBootstrap> => {
  bootstrap ??= axios
    .get<IBootstrap>("/api/v1/session", { withCredentials: true })
    .then((r) => r.data)
    .catch((e) => {
      bootstrap = undefined;
      throw e;
    });
  return bootstrap;
};

/** A fresh key for one logical write. Reuse it when retrying the same write, so it happens once. */
export const newIdempotencyKey = () => crypto.randomUUID().replace(/-/g, "");

const WRITES = new Set(["post", "put", "patch", "delete"]);

spctApi.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (WRITES.has((config.method ?? "get").toLowerCase())) {
    const { csrfToken } = await ensureGatewaySession();
    config.headers.set("X-CSRF-Token", csrfToken);
    if (!config.headers.has("Idempotency-Key")) config.headers.set("Idempotency-Key", newIdempotencyKey());
  }
  return config;
});

spctApi.interceptors.response.use(
  (response) => response,
  (error: AxiosError<Partial<ISpctError>>) => {
    const body = error.response?.data;
    const rejection: ISpctError = {
      status: error.response?.status ?? 0,
      code: body?.code ?? (error.response ? "server_error" : "network"),
      message:
        body?.message ??
        (error.response ? "Something went wrong. Try again." : "You seem to be offline. Check your connection and try again."),
      requestId: body?.requestId,
      fields: body?.fields,
    };
    // A stale CSRF token (new deploy, cleared cookies): fetch a fresh one next time.
    if (rejection.code === "csrf") bootstrap = undefined;
    return Promise.reject(rejection);
  },
);

/** Sends a write with a caller-held key, so a retry after an unknown outcome is the same write. */
export const withKey = (key: string) => ({ headers: { "Idempotency-Key": key } });

/** A write on a versioned record: the key, plus If-Match with the version the operator was looking at. */
export const withKeyAndVersion = (key: string, version: number) => ({ headers: { "Idempotency-Key": key, "If-Match": `"${version}"` } });
