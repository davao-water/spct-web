import type { Ctx } from "./context.ts";
import { hmac, randomReference, randomToken } from "./crypto.ts";
import type { Scope } from "./db.ts";
import { one } from "./db.ts";
import { matchKey } from "./normalize.ts";
import type { PersonName } from "./validate.ts";

export type AttendeeStatus = "active" | "review" | "cancelled" | "merged";

export interface NewPerson extends PersonName {
  batch: number;
  email?: string;
  phone?: string;
}

export interface Contact extends NewPerson {
  email?: string;
  phone?: string;
}

/** Keyed digest for equality lookups on encrypted contact details. */
export const emailKey = (ctx: Ctx, email: string) => hmac(ctx.cfg.lookupKey, `email:${email}`);
const passHash = (ctx: Ctx, token: string) => hmac(ctx.cfg.lookupKey, `pass:${token}`);

/** The context a ciphertext is bound to: it only decrypts on the same event, row and column. */
export const cipherContext = (eventId: string, table: string, id: string, column: string) =>
  `${eventId}:${table}:${id}:${column}`;

async function encryptContact(scope: Scope, ctx: Ctx, table: string, id: string, person: { email?: string; phone?: string }) {
  return {
    email: person.email ? await ctx.cfg.cipher.encrypt(person.email, cipherContext(scope.eventId, table, id, "email")) : null,
    phone: person.phone ? await ctx.cfg.cipher.encrypt(person.phone, cipherContext(scope.eventId, table, id, "phone")) : null,
    key: person.email ? await emailKey(ctx, person.email) : null,
  };
}

export async function decryptField(scope: Scope, ctx: Ctx, table: string, id: string, column: string, cipher: string | null) {
  return cipher ? ctx.cfg.cipher.decrypt(cipher, cipherContext(scope.eventId, table, id, column)) : undefined;
}

/** "SPCT-7K3Q-9XW2". Input is forgiving: spaces, missing hyphens, and O/I/L read as 0/1/1. */
export const formatReference = (code: string) => `SPCT-${code.slice(0, 4)}-${code.slice(4, 8)}`;
export function parseReference(input: string): string | null {
  const bare = input.toUpperCase().replace(/[\s-]/g, "").replace(/^SPCT/, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(bare) ? formatReference(bare) : null;
}

export interface GroupInput {
  contact: Contact;
  source: "online" | "admin" | "walk_in";
  consentVersion: string;
  updates: boolean;
  staffId?: string | null;
  verified?: boolean;
}

export async function createGroup(scope: Scope, ctx: Ctx, input: GroupInput): Promise<{ id: string; reference: string }> {
  const id = crypto.randomUUID();
  const sealed = await encryptContact(scope, ctx, "registration_groups", id, input.contact);
  const now = ctx.now().toISOString();
  const c = input.contact;
  // A clash on the random reference is unlikely; take another rather than fail the registration.
  for (let attempt = 0; attempt < 5; attempt++) {
    const reference = formatReference(randomReference(8));
    const row = await one<{ id: string }>(
      scope.tx,
      `insert into spct_private.registration_groups
         (event_id, id, first_name, last_name, middle_name, maiden_name, suffix, city, batch_year,
          email_cipher, phone_cipher, email_key, reference, source, verified_at, consent_version, consented_at,
          updates_opt_in, staff_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       on conflict (event_id, reference) do nothing
       returning id`,
      [
        scope.eventId, id, c.first, c.last, c.middle ?? null, c.maiden ?? null, c.suffix ?? null, c.city ?? null, c.batch,
        sealed.email, sealed.phone, sealed.key, reference, input.source, input.verified ? now : null,
        input.consentVersion, now, input.updates, input.staffId ?? null,
      ],
    );
    if (row) return { id, reference };
  }
  throw new Error("Could not allocate a registration reference.");
}

export interface AddedAttendee {
  id: string;
  status: "active" | "review";
  passToken?: string;
}

/**
 * Adds one person. Lookups for the same name and batch are serialised, so two registrations
 * of the same person at once still meet. A likely duplicate goes to staff review (no pass yet)
 * and the existing record is left alone; nothing about it is returned.
 */
export async function addAttendee(
  scope: Scope,
  ctx: Ctx,
  groupId: string,
  person: NewPerson,
  isOrganizer: boolean,
): Promise<AddedAttendee> {
  const key = matchKey(person.first, person.last, person.batch);
  await scope.tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`${scope.eventId}|${key}`]);
  const existing = await scope.tx.query<{ id: string }>(
    "select id from spct_private.attendees where match_key = $1 and status in ('active','review')",
    [key],
  );
  const id = crypto.randomUUID();
  const status = existing.length ? "review" : "active";
  const sealed = await encryptContact(scope, ctx, "attendees", id, person);
  await scope.tx.query(
    `insert into spct_private.attendees
       (event_id, id, group_id, is_organizer, first_name, last_name, middle_name, maiden_name, suffix, city, batch_year,
        email_cipher, phone_cipher, email_key, match_key, status, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
             -- The request's time, as every other record has, plus the time spent so far in this
             -- transaction, so people added together keep the order they were entered in.
             $17::timestamptz + (clock_timestamp() - transaction_timestamp()))`,
    [
      scope.eventId, id, groupId, isOrganizer, person.first, person.last, person.middle ?? null, person.maiden ?? null,
      person.suffix ?? null, person.city ?? null, person.batch, sealed.email, sealed.phone, sealed.key, key, status,
      ctx.now().toISOString(),
    ],
  );
  for (const other of existing) {
    const [left, right] = other.id < id ? [other.id, id] : [id, other.id];
    await scope.tx.query(
      `insert into spct_private.duplicate_reviews (event_id, id, left_id, right_id, decision)
       values ($1, $2, $3, $4, 'pending') on conflict (event_id, left_id, right_id) do nothing`,
      [scope.eventId, crypto.randomUUID(), left, right],
    );
  }
  return status === "active" ? { id, status, passToken: await issuePass(scope, ctx, id) } : { id, status };
}

/**
 * A new pass for one person: any current pass is revoked in the same transaction, so only
 * the newest QR admits. Stores the token's keyed hash for scanning and an encrypted copy for display.
 */
export async function issuePass(scope: Scope, ctx: Ctx, attendeeId: string): Promise<string> {
  await scope.tx.query(
    "update spct_private.passes set revoked_at = $2 where attendee_id = $1 and revoked_at is null",
    [attendeeId, ctx.now().toISOString()],
  );
  const token = randomToken(32);
  const id = crypto.randomUUID();
  await scope.tx.query(
    `insert into spct_private.passes (event_id, id, attendee_id, token_hash, token_cipher)
     values ($1, $2, $3, $4, $5)`,
    [
      scope.eventId, id, attendeeId, await passHash(ctx, token),
      await ctx.cfg.cipher.encrypt(token, cipherContext(scope.eventId, "passes", id, "token")),
    ],
  );
  return token;
}

/** The current pass's token, for showing the QR again. */
export async function currentPassToken(scope: Scope, ctx: Pick<Ctx, "cfg">, attendeeId: string): Promise<string | undefined> {
  const pass = await one<{ id: string; token_cipher: string }>(
    scope.tx,
    "select id, token_cipher from spct_private.passes where attendee_id = $1 and revoked_at is null",
    [attendeeId],
  );
  return pass ? ctx.cfg.cipher.decrypt(pass.token_cipher, cipherContext(scope.eventId, "passes", pass.id, "token")) : undefined;
}

export async function findPassHolder(scope: Scope, ctx: Ctx, token: string) {
  return one<{ attendee_id: string; revoked_at: string | null }>(
    scope.tx,
    "select attendee_id, revoked_at from spct_private.passes where token_hash = $1",
    [await passHash(ctx, token)],
  );
}

/** Display name: "Maria Santos-Reyes (née Cruz) Jr." stays short — first and last, with suffix. */
export const displayName = (p: { first_name: string; last_name: string; suffix?: string | null }) =>
  [p.first_name, p.last_name, p.suffix].filter(Boolean).join(" ");
