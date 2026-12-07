import type { IApiError } from "../../models/common/error.model";

/** How long a mock call takes, so loading states show as they will for real. */
const MOCK_LATENCY_MS = 250;

/**
 * Resolves like an API call: after a short delay, with a copy — so a screen
 * that mutates what it was given can't change the mock database behind it.
 */
export const mockResponse = <T>(value: T, ms = MOCK_LATENCY_MS): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));

/** Rejects the way the axios client does: with the API's error body. */
export const mockError = (status: number, message: string): Promise<never> =>
  new Promise((_, reject) =>
    setTimeout(() => {
      const error: IApiError = { status, title: "Request failed", message, errors: [] };
      reject(error);
    }, MOCK_LATENCY_MS),
  );

/** A small seeded PRNG, so the generated data is the same on every load. */
export const seededRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
