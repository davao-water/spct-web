import type { ISpctError } from "../models/data/spct/spct.common.model";

/** Whether a rejection is the v2 API's error body (see spct.http.utils). */
export const isSpctError = (error: unknown): error is ISpctError =>
  typeof error === "object" && error !== null && typeof (error as ISpctError).code === "string" &&
  typeof (error as ISpctError).message === "string";

/** Sign-in refusals, worded for the person at the sign-in page rather than for a developer. */
const SIGN_IN_REFUSALS: Record<string, string> = {
  not_staff: "This account isn't on the event team. Ask an administrator to invite you.",
  account_inactive: "This account is turned off. Ask an administrator to turn it back on.",
  no_assignment: "You have no role in this event yet. Ask an administrator to assign one.",
  mfa_required: "Finish the authenticator step first, then try again.",
  forbidden: "You don't have access to the staff app.",
  unauthenticated: "Your sign-in couldn't be verified. Sign in again.",
};

export const signInErrorMessage = (error: unknown) =>
  (isSpctError(error) && SIGN_IN_REFUSALS[error.code]) ||
  spctErrorMessage(error, "Couldn't sign you in. Try again.");

/** The API's own message (already worded for staff), or the fallback for anything else. */
export const spctErrorMessage = (error: unknown, fallback: string) => {
  if (!isSpctError(error)) return fallback;
  if (error.code === "forbidden") return "You don't have access to that.";
  return error.message.trim() || fallback;
};

/** The field errors the API named, keyed as it named them ("contact.email"). */
export const spctFieldErrors = (error: unknown): Record<string, string> =>
  (isSpctError(error) && error.fields) || {};

/** The API's field errors as form fields: "classmates.2.first" → ["classmates", 2, "first"]. */
export const spctFieldData = (error: unknown) =>
  Object.entries(spctFieldErrors(error)).map(([key, message]) => ({
    name: key.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part)),
    errors: [message],
  }));
