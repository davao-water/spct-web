import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { IApiError } from "../models/common/error.model";
import { myRegistrationRecordPath, staffSignInPath } from "../routes/common/main.route";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/**
 * Whether the app talks to Supabase. Without the two keys — and always under
 * Vitest — the services keep answering from the in-memory mock, so the app
 * still runs with no backend.
 */
export const isSupabaseConfigured = !!(url && anonKey) && import.meta.env.MODE !== "test";

/** An emailed sign-in link lands with its session in the address bar's hash. */
const linkSessionIn = (path: string) => (location: URL, params: Record<string, string>) =>
  location.pathname.replace(/\/+$/, "").startsWith(path) &&
  Boolean(params.access_token || params.error_description);

let staff: SupabaseClient | undefined;
let registrant: SupabaseClient | undefined;

/**
 * Staff, signed in with Supabase email login. Its session is what the staff
 * functions check against the Roles matrix. It only picks up a sign-in link
 * that lands on the staff sign-in page, so a registrant's link isn't taken as
 * a staff login.
 */
export const staffClient = () =>
  (staff ??= createClient(url!, anonKey!, {
    auth: {
      storageKey: "sa-staff-auth",
      flowType: "implicit",
      detectSessionInUrl: linkSessionIn(staffSignInPath),
    },
  }));

/**
 * The public site. Anonymous except for the moment a registrant opens their
 * emailed link on My Registration: that login is swapped for a registration
 * session (useRegistrantSessionStore) and then signed out.
 */
export const registrantClient = () =>
  (registrant ??= createClient(url!, anonKey!, {
    auth: {
      storageKey: "sa-registrant-auth",
      flowType: "implicit",
      autoRefreshToken: false,
      detectSessionInUrl: linkSessionIn(myRegistrationRecordPath),
    },
  }));

/** Whether this page load carries an emailed sign-in link. */
export const hasSignInLinkInUrl = () => /(^#|&)(access_token|error_description)=/.test(window.location.hash);

/** The API's error shape (IApiError), from a Supabase or network failure. */
export const toApiError = (
  error: { message?: string; code?: string; status?: number } | null,
  status?: number,
): IApiError => {
  const code = error?.code ?? "";
  const httpStatus = /^PT\d{3}$/.test(code) ? Number(code.slice(2)) : status || error?.status || 500;
  const raw = error?.message ?? "";
  return {
    status: httpStatus,
    title: "",
    message:
      // A function the caller's role may not run at all is "permission denied
      // for function admin_…" from Postgres; say it plainly instead.
      code === "42501"
        ? "You don't have access to this."
        : // The browser's own words for a dropped connection.
          /failed to fetch|networkerror|load failed/i.test(raw)
          ? "Couldn't reach the server. Check your connection and try again."
          : raw || "Something went wrong.",
    errors: [],
  };
};

/**
 * The functions answer with JSON nulls where the models have optional fields;
 * dropping them keeps `field?: T` honest (undefined, never null).
 */
const withoutNulls = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withoutNulls);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, withoutNulls(v)]),
    );
  }
  return value;
};

/** Calls a database function; rejects with IApiError like the axios client does. */
export const callRpc = async <T>(
  client: SupabaseClient,
  fn: string,
  args?: Record<string, unknown>,
): Promise<T> => {
  const { data, error, status } = await client.rpc(fn, args);
  if (error) throw toApiError(error, status);
  return withoutNulls(data) as T;
};

/**
 * A public image stored as "bucket/path" in the database becomes its public
 * URL; a full URL or an absolute path is used as it is.
 */
export const publicFileUrl = (value?: string) => {
  if (!value) return undefined;
  if (/^(https?:|data:|blob:|\/)/.test(value)) return value;
  const [bucket, ...rest] = value.split("/");
  if (!rest.length) return undefined;
  return registrantClient().storage.from(bucket).getPublicUrl(rest.join("/")).data.publicUrl;
};
