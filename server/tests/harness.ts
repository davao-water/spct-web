import type { SpctConfig } from "../../supabase/functions/_shared/spct/config.ts";
import type { Ctx, Reply, StaffClaims } from "../../supabase/functions/_shared/spct/context.ts";
import { FieldCipher, randomBytes, randomToken, toB64url } from "../../supabase/functions/_shared/spct/crypto.ts";
import type { Db } from "../../supabase/functions/_shared/spct/db.ts";
import type { Mailer, OutgoingMail } from "../../supabase/functions/_shared/spct/mail.ts";
import { handle } from "../../supabase/functions/_shared/spct/router.ts";
import { inject } from "vitest";
import { openPglite } from "../db/pglite.ts";
import { freshDatabase } from "../pg/realdb.ts";
import { addRehearsalStaff, EVENT_SLUG, openForRehearsal, type Queryable } from "../rehearsal.ts";

export class MemoryMailer implements Mailer {
  readonly sent: Array<OutgoingMail & { providerRef: string }> = [];
  async send(mail: OutgoingMail) {
    const providerRef = `mem-${this.sent.length + 1}`;
    this.sent.push({ ...mail, providerRef });
    return { providerRef };
  }
  async find(_eventId: string, customId: string) {
    return this.sent.find((m) => m.customId === customId)?.providerRef;
  }
  /** The six-digit code in the latest message to this address. */
  codeFor(to: string): string {
    const mail = [...this.sent].reverse().find((m) => m.to === to);
    const code = mail?.text.match(/\b(\d{6})\b/)?.[1];
    if (!code) throw new Error(`No code was sent to ${to}.`);
    return code;
  }
}

/** Test stand-in for Supabase Auth: "test:<sub>:<email>:<aal>". */
async function verifyTestToken(token: string): Promise<StaffClaims> {
  const [kind, sub, email, aal] = token.split(":");
  if (kind !== "test" || !sub) throw new Error("bad token");
  return { sub, email, aal };
}

export interface Env {
  pg: Queryable;
  db: Db;
  cfg: SpctConfig;
  mailer: MemoryMailer;
  clock: { now: Date };
  browser(slug?: string): Browser;
  staff(role: string, opts?: { batch?: number; name?: string }): Promise<Browser>;
}

/**
 * A fresh database with the migrations applied: in-memory PGlite by default, or the one given
 * (the real-Postgres suite passes a database copied from its migrated template).
 */
export async function makeEnv(opts: { open?: boolean; source?: { pg: Queryable; db: Db; dbMode?: SpctConfig["dbMode"] } } = {}): Promise<Env> {
  // Under `npm run test:pg` every test gets its own copy of the migrated template on a real cluster.
  const realPg = inject("pgUrl");
  const source = opts.source ?? (realPg ? { ...(await freshDatabase(realPg, 4)), dbMode: "postgres" as const } : undefined);
  const { pg, db } = source ?? (await openPglite());
  const cfg: SpctConfig = {
    gatewaySecret: randomBytes(32),
    lookupKey: randomBytes(32),
    cipher: new FieldCipher(`v1:${toB64url(randomBytes(32))}`),
    mailMode: "capture",
    requireMfa: true,
    devTools: false,
    dbMode: source?.dbMode ?? "pglite",
  };
  if (opts.open !== false) await openForRehearsal(pg);
  const mailer = new MemoryMailer();
  const clock = { now: new Date("2027-05-16T07:00:00Z") };
  const env: Env = {
    pg,
    db,
    cfg,
    mailer,
    clock,
    browser: (slug = EVENT_SLUG) => new Browser(env, slug),
    async staff(role, o = {}) {
      const email = `${role}.${crypto.randomUUID().slice(0, 8)}@example.org`;
      const { authUserId } = await addRehearsalStaff(pg, cfg.lookupKey, { email, name: o.name ?? role, role, batch: o.batch });
      const b = env.browser();
      const r = await b.post("/staff/login", undefined, { bearer: `test:${authUserId}:${email}:aal2` });
      if (r.status !== 200) throw new Error(`staff login failed: ${JSON.stringify(r.body)}`);
      return b;
    },
  };
  return env;
}

/** One browser: keeps its cookies (session tokens) the way the gateway would. */
export interface CallOptions {
  key?: string;
  bearer?: string;
  nonce?: string;
  ifMatch?: string | number;
}

export class Browser {
  guestId = crypto.randomUUID();
  organizer?: string;
  staffToken?: string;
  displayToken?: string;

  private readonly env: Env;
  private readonly slug: string;

  constructor(env: Env, slug: string) {
    this.env = env;
    this.slug = slug;
  }

  async call(method: string, path: string, body?: unknown, opts: CallOptions = {}): Promise<Reply> {
    const ctx: Ctx = {
      db: this.env.db,
      cfg: this.env.cfg,
      mailer: this.env.mailer,
      now: () => this.env.clock.now,
      requestId: crypto.randomUUID(),
      guestId: this.guestId,
      organizerToken: this.organizer,
      staffToken: this.staffToken,
      displayToken: this.displayToken,
      bearer: opts.bearer,
      idempotencyKey: method === "GET" ? undefined : (opts.key ?? randomToken(18)),
      ifMatch: opts.ifMatch === undefined ? undefined : String(opts.ifMatch),
      verifyStaffToken: verifyTestToken,
    };
    const reply = await handle(ctx, { method, url: `/events/${this.slug}${path}`, body, nonce: opts.nonce ?? crypto.randomUUID() });
    for (const s of reply.sessions ?? []) {
      if (s.kind === "organizer") this.organizer = s.token ?? undefined;
      else if (s.kind === "display") this.displayToken = s.token ?? undefined;
      else this.staffToken = s.token ?? undefined;
    }
    return reply;
  }

  get = (path: string) => this.call("GET", path);
  post = (path: string, body?: unknown, opts?: CallOptions) => this.call("POST", path, body, opts);
  patch = (path: string, body?: unknown, opts?: CallOptions) => this.call("PATCH", path, body, opts);
  delete = (path: string, opts?: CallOptions) => this.call("DELETE", path, undefined, opts);
}

/** `.data` of a Result body. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const data = (r: Reply): any => (r.body as { data: unknown }).data;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const body = (r: Reply): any => r.body;

export const registration = (over: Record<string, unknown> = {}) => ({
  contact: {
    name: { first: "Alex", last: "Example", city: "Davao City" },
    batch: 2002,
    email: "alex@example.org",
    phone: "09000000000",
  },
  attending: false,
  classmates: [{ first: "Sam", last: "Example" }, { first: "Jo", last: "Example" }],
  consentVersion: "draft-1",
  authorized: true,
  updates: false,
  ...over,
});
