import { useRef } from "react";
import { newIdempotencyKey } from "../../utils/spct.http.utils";

/**
 * Idempotency-Keys for one kind of write. The same body gets the same key until `done()`, so
 * retrying after a dropped connection repeats the write rather than doing it twice; a different
 * body (another code typed) gets a new key.
 */
export const useWriteKey = () => {
  const last = useRef<{ key: string; body: string } | null>(null);
  return {
    keyFor: (body: unknown) => {
      const json = JSON.stringify(body);
      if (last.current?.body !== json) last.current = { key: newIdempotencyKey(), body: json };
      return last.current.key;
    },
    /** The write finished (or was refused): the next one is a new write. */
    done: () => {
      last.current = null;
    },
  };
};
