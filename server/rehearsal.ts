import type { PGlite } from "@electric-sql/pglite";
import { hmac } from "../supabase/functions/_shared/spct/crypto.ts";
import { normalizeEmail } from "../supabase/functions/_shared/spct/normalize.ts";

export const EVENT_ID = "10000000-0000-4000-8000-000000000001";
export const EVENT_SLUG = "homecoming-2027";
export const MAIN_ENTRANCE = "20000000-0000-4000-8000-000000000300";
export const GATE_2 = "20000000-0000-4000-8000-000000000301";

/**
 * Opens the draft event for a local rehearsal: online registration, walk-ins, the gate and merchandise
 * sales with every offline method. Never run against production.
 */
export async function openForRehearsal(pg: PGlite) {
  await pg.query(
    `update spct_private.events set state = 'live',
       settings = settings || '{"online":true,"walk":true,"gate":true,"sales":true,"payment_methods":["cash","gcash","bank"],"consent_version":"draft-1"}'::jsonb
     where id = $1`,
    [EVENT_ID],
  );
}

/** Rehearsal sizes: plenty of the middle sizes, a few at the ends. */
const REHEARSAL_STOCK: Record<string, number> = { Standard: 30, XS: 4, S: 12, M: 15, L: 15, XL: 10, "2XL": 5, "3XL": 3 };

/** Lists the catalog and counts opening stock, once, through the stock ledger like any delivery. */
export async function stockForRehearsal(pg: PGlite) {
  const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from spct_private.stock_movements where event_id = $1", [EVENT_ID]);
  if (rows[0].n > 0) return;
  await pg.query("update spct_private.products set listed = true where event_id = $1", [EVENT_ID]);
  const skus = await pg.query<{ id: string; variant: string }>("select id, variant from spct_private.skus where event_id = $1", [EVENT_ID]);
  for (const s of skus.rows) {
    const qty = REHEARSAL_STOCK[s.variant] ?? 10;
    await pg.query("update spct_private.skus set on_hand = on_hand + $2, version = version + 1 where id = $1", [s.id, qty]);
    await pg.query(
      `insert into spct_private.stock_movements (event_id, id, sku_id, delta_hand, delta_reserved, reason) values ($1, $2, $3, $4, 0, 'Opening stock (rehearsal)')`,
      [EVENT_ID, crypto.randomUUID(), s.id, qty],
    );
  }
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
