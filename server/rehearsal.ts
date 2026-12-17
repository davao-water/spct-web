import type { PGlite } from "@electric-sql/pglite";
import { hmac } from "../supabase/functions/_shared/spct/crypto.ts";
import { normalizeEmail } from "../supabase/functions/_shared/spct/normalize.ts";

export const EVENT_ID = "10000000-0000-4000-8000-000000000001";
export const EVENT_SLUG = "homecoming-2027";
export const MAIN_ENTRANCE = "20000000-0000-4000-8000-000000000300";
export const GATE_2 = "20000000-0000-4000-8000-000000000301";

/** Opens the draft event for a local rehearsal: online registration, walk-ins and the gate. Never run against production. */
export async function openForRehearsal(pg: PGlite) {
  await pg.query(
    `update spct_private.events set state = 'live',
       settings = settings || '{"online":true,"walk":true,"gate":true,"consent_version":"draft-1"}'::jsonb
     where id = $1`,
    [EVENT_ID],
  );
}

/**
 * A staff member with a role in the event, as the migration owner would add one. On PGlite there
 * is no Supabase Auth, so a stand-in auth user is created and the account is active at once.
 */
export async function addRehearsalStaff(
  pg: PGlite,
  lookupKey: Uint8Array<ArrayBuffer>,
  staff: { email: string; name: string; role: string; batch?: number },
): Promise<{ staffId: string; authUserId: string }> {
  const authUserId = crypto.randomUUID();
  const staffId = crypto.randomUUID();
  const email = normalizeEmail(staff.email);
  await pg.query("insert into auth.users (id, email) values ($1, $2)", [authUserId, email]);
  await pg.query(
    "insert into spct_private.staff (id, email_key, display_name, auth_user_id, status) values ($1, $2, $3, $4, 'active')",
    [staffId, await hmac(lookupKey, `email:${email}`), staff.name, authUserId],
  );
  await pg.query(
    "insert into spct_private.assignments (event_id, id, staff_id, role_code, batch_year) values ($1, $2, $3, $4, $5)",
    [EVENT_ID, crypto.randomUUID(), staffId, staff.role, staff.batch ?? null],
  );
  return { staffId, authUserId };
}
