import postgres, { type Sql } from "postgres";
import { PostgresDb, plain } from "../db/adapters.ts";
import { PG_TYPES } from "../../supabase/functions/_shared/spct/db.ts";
import type { Queryable } from "../rehearsal.ts";

export interface RealDatabase {
  name: string;
  /** The pool the API runs on, as in the Edge Function (prepare off, as through the transaction pooler). */
  sql: Sql;
  db: PostgresDb;
  /** Setup and assertions as the migration owner, outside any event scope. */
  pg: Queryable;
  /** A separate connection, for holding a transaction open in race tests. */
  connect(max?: number): Sql;
  close(): Promise<void>;
}

/** A fresh copy of the migrated template on the run's cluster. */
export async function freshDatabase(base: string, max = 10): Promise<RealDatabase> {
  const name = `t_${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
  const admin = postgres(`${base}/postgres`, { max: 1, onnotice: () => {} });
  try {
    // Two copies from one template at the same moment can collide on the template's lock; retry briefly.
    for (let attempt = 0; ; attempt++) {
      try {
        await admin.unsafe(`create database ${name} template spct_template`);
        break;
      } catch (e) {
        if (attempt >= 20 || !/being accessed by other users/.test(String(e))) throw e;
        await new Promise((r) => setTimeout(r, 100 + Math.random() * 200));
      }
    }
  } finally {
    await admin.end();
  }
  const connect = (n = max) => postgres(`${base}/${name}`, { max: n, prepare: false, idle_timeout: 5, onnotice: () => {}, types: PG_TYPES });
  const sql = connect();
  return {
    name,
    sql,
    db: new PostgresDb(sql),
    pg: {
      query: async <R>(text: string, params: unknown[] = []) => ({
        rows: (await sql.unsafe(text, params as never[])).map((r) => plain<R>(r as Record<string, unknown>)),
      }),
    },
    connect,
    close: () => sql.end({ timeout: 5 }),
  };
}
