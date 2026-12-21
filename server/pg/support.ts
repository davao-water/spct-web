import { afterEach, expect, inject } from "vitest";
import type { Db, Tx } from "../../supabase/functions/_shared/spct/db.ts";
import { makeEnv, type Env } from "../tests/harness.ts";
import { freshDatabase, type RealDatabase } from "./realdb.ts";

/**
 * The next `n` transactions each open on their own connection, run one statement (so BEGIN has
 * reached the server) and then wait for the others before doing their work. With that, a race
 * test's requests really are inside the database at the same time, not merely sent together.
 */
export class BarrierDb implements Db {
  private gate?: { n: number; claimed: number; arrived: number; release: () => void; open: Promise<void>; met: boolean };
  private readonly inner: Db;
  constructor(inner: Db) {
    this.inner = inner;
  }

  arm(n: number) {
    let release!: () => void;
    const open = new Promise<void>((r) => (release = r));
    const gate = { n, claimed: 0, arrived: 0, release, open, met: false };
    this.gate = gate;
    return gate;
  }

  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    const gate = this.gate && this.gate.claimed < this.gate.n ? this.gate : undefined;
    if (gate) gate.claimed++;
    return this.inner.transaction(async (tx) => {
      if (gate) {
        await tx.query("select 1");
        gate.arrived++;
        if (gate.arrived === gate.n) {
          gate.met = true;
          gate.release();
        }
        await Promise.race([gate.open, new Promise((_, reject) => setTimeout(() => reject(new Error("barrier: the others never arrived")), 15_000))]);
      }
      return work(tx);
    });
  }
}

/** Does all of a request's work, then fails before COMMIT: a crashed function or a lost connection. */
export class FailingDb implements Db {
  failNext = false;
  private readonly inner: Db;
  constructor(inner: Db) {
    this.inner = inner;
  }
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    const fail = this.failNext;
    this.failNext = false;
    return this.inner.transaction(async (tx) => {
      const out = await work(tx);
      if (fail) throw new Error("simulated failure before commit");
      return out;
    });
  }
}

export interface RealEnv extends Env {
  real: RealDatabase;
  barrier: BarrierDb;
  failing: FailingDb;
  /** Runs the calls with their transactions held open together, and checks they met. */
  race<T>(...calls: Array<() => Promise<T>>): Promise<T[]>;
}

const opened: RealDatabase[] = [];
afterEach(async () => {
  for (const r of opened.splice(0)) await r.close();
});

export async function realEnv(pool = 24): Promise<RealEnv> {
  const real = await freshDatabase(inject("pgUrl"), pool);
  opened.push(real);
  const failing = new FailingDb(real.db);
  const barrier = new BarrierDb(failing);
  const env = await makeEnv({ source: { pg: real.pg, db: barrier, dbMode: "postgres" } });
  return Object.assign(env, {
    real,
    barrier,
    failing,
    async race<T>(...calls: Array<() => Promise<T>>) {
      const gate = barrier.arm(calls.length);
      const out = await Promise.all(calls.map((c) => c()));
      expect(gate.met, "every request was inside the database at once").toBe(true);
      return out;
    },
  });
}

export const letters = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => "abcdefghijklmnopqrstuvwxyz"[b % 26]).join("");
/** Letters only, so a made-up person passes the name rules and never looks like a duplicate. */
export const unique = () => `Q${letters()}`;
