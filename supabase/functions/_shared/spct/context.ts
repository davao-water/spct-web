import type { SpctConfig } from "./config.ts";
import type { Db } from "./db.ts";
import type { Mailer } from "./mail.ts";

/** A verified Supabase Auth access token. */
export interface StaffClaims {
  sub: string;
  email?: string;
  /** "aal2" once the login passed MFA. */
  aal?: string;
}

/** Everything one request may use. Built by the Edge entry (or the local in-process gateway) after the envelope checks out. */
export interface Ctx {
  db: Db;
  cfg: SpctConfig;
  mailer: Mailer;
  now: () => Date;
  requestId: string;
  /** The gateway's guest session: scopes idempotency keys before anyone signs in. */
  guestId: string;
  organizerToken?: string;
  staffToken?: string;
  /** The venue display's grant (display_pairings), never a staff or organizer session. */
  displayToken?: string;
  /** Supabase access token, only on the staff login exchange. */
  bearer?: string;
  idempotencyKey?: string;
  /** The If-Match header, for edits that must not overwrite a newer version. */
  ifMatch?: string;
  verifyStaffToken: (token: string) => Promise<StaffClaims>;
}

export type SessionKind = "organizer" | "staff";
/** Cookies the gateway keeps: the two sessions plus the display grant. */
export type CookieKind = SessionKind | "display";

/** Cookie changes the gateway applies; the Edge API never sets cookies itself. */
export interface SessionOp {
  kind: CookieKind;
  /** null clears the cookie. */
  token: string | null;
  maxAge?: number;
}

export interface Reply {
  status: number;
  body: unknown;
  sessions?: SessionOp[];
}

export const ok = (body: unknown, sessions?: SessionOp[]): Reply => ({ status: 200, body, sessions });
