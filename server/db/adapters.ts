import type { PGlite, Transaction } from "@electric-sql/pglite";
import type { Sql } from "postgres";
import type { Db, Tx } from "../../supabase/functions/_shared/spct/db.ts";

// Both drivers return timestamps as Date; the handlers expect ISO strings, the same on every driver.
export function plain<R>(row: Record<string, unknown>): R {
  for (const [k, v] of Object.entries(row)) if (v instanceof Date) row[k] = v.toISOString();
  return row as R;
}

/** PGlite: real Postgres in WebAssembly, one connection. Tests and local rehearsal. */
export class PgliteDb implements Db {
  readonly pg: PGlite;
  constructor(pg: PGlite) {
    this.pg = pg;
  }

  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.pg.transaction((t: Transaction) =>
      work({
        query: async <R>(text: string, params: unknown[] = []) =>
          (await t.query<Record<string, unknown>>(text, params)).rows.map((r) => plain<R>(r)),
      }),
    );
  }
}

/** postgres.js over the pooled connection (transaction mode: no prepared statements, no session state). */
export class PostgresDb implements Db {
  readonly sql: Sql;
  constructor(sql: Sql) {
    this.sql = sql;
  }

  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    return this.sql.begin((t) =>
      work({
        query: async <R>(text: string, params: unknown[] = []) =>
          (await t.unsafe(text, params as never[])).map((r) => plain<R>(r as Record<string, unknown>)),
      }),
    ) as Promise<T>;
  }
}
