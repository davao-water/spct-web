import { useCallback, useRef } from "react";
import { newIdempotencyKey } from "../../utils/spct.http.utils";
import { isSpctError } from "../../utils/spct.error.utils";

/** A lost connection or a server failure: the write may or may not have happened. */
const outcomeUnknown = (error: unknown) => !isSpctError(error) || error.status === 0 || error.status >= 500;

/**
 * Idempotency-Keys for one kind of write. Sending the same request again after
 * an unknown outcome reuses its key, so the server does it at most once; a
 * different request, or one after a definite answer, gets a fresh key.
 */
export const useWriteKey = () => {
  const pending = useRef<{ signature: string; key: string } | undefined>(undefined);

  /** Runs `write` with the key for `body`. */
  const send = useCallback(async <T,>(body: unknown, write: (key: string) => Promise<T>): Promise<T> => {
    const signature = JSON.stringify(body ?? null);
    if (pending.current?.signature !== signature) pending.current = { signature, key: newIdempotencyKey() };
    try {
      const result = await write(pending.current.key);
      pending.current = undefined;
      return result;
    } catch (error) {
      if (!outcomeUnknown(error)) pending.current = undefined;
      throw error;
    }
  }, []);

  return send;
};
