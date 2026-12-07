import type { IApiError } from "../models/common/error.model";

/**
 * Whether a rejection carries the API's error body. Everything reaching an
 * `onError` is `unknown` — a network failure or a thrown Error gets there too —
 * so the shape is checked rather than assumed.
 */
export const isApiError = (error: unknown): error is IApiError =>
  typeof error === "object" &&
  error !== null &&
  typeof (error as IApiError).message === "string";

/**
 * The reason the API gave, for showing to the teller. Falls back to the
 * caller's wording when the rejection isn't an API error (a dropped connection,
 * say) or came back without a message.
 */
export const getApiErrorMessage = (error: unknown, fallback: string): string =>
  isApiError(error) && error.message.trim() ? error.message : fallback;
