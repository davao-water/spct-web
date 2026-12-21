import { notFound } from "./errors.ts";

/** One transaction. Every query is parameterised; table names are always schema-qualified. */
export interface Tx {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<R[]>;
}

/** A database that runs work in short transactions (postgres.js in the Edge Function, PGlite in tests and local dev). */
export interface Db {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export interface Scope {
  tx: Tx;
  eventId: string;
}

/**
 * Runs `work` in one transaction as `spct_runtime`, scoped to the event the slug names.
 * Row Level Security only shows rows of that event; authorisation still happens in the handlers.
 */
export function inEvent<T>(db: Db, slug: string, work: (scope: Scope) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.query("set local role spct_runtime");
    const [row] = await tx.query<{ id: string | null }>("select spct_private.resolve_event($1) as id", [slug]);
    if (!row?.id) throw notFound("That event doesn’t exist.");
    await tx.query("select set_config('spct.event_id', $1, true)", [row.id]);
    return work({ tx, eventId: row.id });
  });
}

/** First row or undefined. */
export async function one<R>(tx: Tx, text: string, params: unknown[] = []): Promise<R | undefined> {
  const rows = await tx.query<R>(text, params);
  return rows[0];
}

/**
 * Options every postgres.js pool must pass. postgres.js binds a parameter aimed at a json or jsonb
 * column through JSON.stringify, so the JSON text these handlers send (what PGlite takes) would be
 * stored as one JSON string instead of an object. Text goes in as written; anything else is encoded.
 * Found by the real-PostgreSQL suite (npm run test:pg); PGlite can't show it.
 */
const jsonParam = (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x));
export const PG_TYPES = {
  jsonText: { to: 114, from: [114], serialize: jsonParam, parse: (x: string) => JSON.parse(x) },
  jsonbText: { to: 3802, from: [3802], serialize: jsonParam, parse: (x: string) => JSON.parse(x) },
};
