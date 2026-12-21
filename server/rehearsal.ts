import { hmac } from "../supabase/functions/_shared/spct/crypto.ts";
import { normalizeEmail } from "../supabase/functions/_shared/spct/normalize.ts";

/** What the rehearsal helpers need of a database: PGlite, or postgres.js through the real-Postgres harness. */
export interface Queryable {
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[] }>;
}

export const EVENT_ID = "10000000-0000-4000-8000-000000000001";
export const EVENT_SLUG = "homecoming-2027";
export const MAIN_ENTRANCE = "20000000-0000-4000-8000-000000000300";
export const GATE_2 = "20000000-0000-4000-8000-000000000301";

/**
 * Opens the draft event for a local rehearsal: online registration, walk-ins, the gate and merchandise
 * sales with every offline method, the raffle and the venue display. Never run against production.
 */
export async function openForRehearsal(pg: Queryable) {
  await pg.query(
    `update spct_private.events set state = 'live',
       settings = settings || '{"online":true,"walk":true,"gate":true,"sales":true,"payment_methods":["cash","gcash","bank"],"draw":true,"wall":true,"consent_version":"draft-1"}'::jsonb
     where id = $1`,
    [EVENT_ID],
  );
}

/** Rehearsal sizes: plenty of the middle sizes, a few at the ends. */
const REHEARSAL_STOCK: Record<string, number> = { Standard: 30, XS: 4, S: 12, M: 15, L: 15, XL: 10, "2XL": 5, "3XL": 3 };

/** Lists the catalog and counts opening stock, once, through the stock ledger like any delivery. */
export async function stockForRehearsal(pg: Queryable) {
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

/** The v29 sample prizes, for a local rehearsal only, once. Real prizes are entered by the raffle committee. */
export async function prizesForRehearsal(pg: Queryable) {
  const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from spct_private.prizes where event_id = $1", [EVENT_ID]);
  if (rows[0].n > 0) return;
  const prizes: Array<[string, string, string, number]> = [
    ["SPCT Homecoming Bundle", "DosMildos · Batch 2002", "Door prize", 5],
    ["₱1,000 Gift Certificate", "Bayabas Bakeshop", "Door prize", 10],
    ["Weekend Getaway", "Petrean Builders", "Major prize", 2],
    ["Grand Cash Prize · ₱10,000", "DosMildos · Batch 2002", "Grand prize", 1],
  ];
  for (const [name, sponsor, category, qty] of prizes) {
    await pg.query("insert into spct_private.prizes (event_id, id, name, sponsor, category, qty) values ($1, $2, $3, $4, $5, $6)", [
      EVENT_ID,
      crypto.randomUUID(),
      name,
      sponsor,
      category,
      qty,
    ]);
  }
}

/**
 * A staff member with a role in the event, as the migration owner would add one. On PGlite there
 * is no Supabase Auth, so a stand-in auth user is created and the account is active at once.
 */
export async function addRehearsalStaff(
  pg: Queryable,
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

/**
 * v29's sample website content, published once, for a local rehearsal only. Real content is
 * written by the content team in Website content.
 */
export async function contentForRehearsal(pg: Queryable) {
  const { rows } = await pg.query<{ n: number }>("select count(*)::int as n from spct_private.content_items where event_id = $1", [EVENT_ID]);
  if (rows[0].n > 0) return;
  const staff = await pg.query<{ id: string }>("select id from spct_private.staff where status = 'active' order by created_at limit 1");
  if (!staff.rows.length) return;
  const program = ["Registration and check-in", "Opening program", "Dinner and fellowship", "Alumni recognition", "Entertainment", "Grand raffle"];
  const times = ["15:00", "17:00", "18:00", "19:00", "20:00", "21:00"];
  const entries: Array<[string, Record<string, unknown>]> = [
    ["homepage", {
      title: "74th Grand Alumni Homecoming", body: "Invite your batchmates and come home together.",
      line1: "Managlahi man ang dalan,", line2: "usa’g gigikanan.", tag: "Balik. Magkita. Magsadya.", cta: "Register now", hidden: [],
    }],
    ["announcements", { title: "Registration is free", body: "Admission is sponsored by **DosMildos, Batch 2002**. Register yourself and your classmates on the [registration page](/spct/alumni/register).", group: "Registration", pin: true }],
    ["announcements", { title: "Gather your batch", body: "Share the homecoming date with your classmates.\n\n- Check your year in the [batch roll call](/spct/alumni/batches)\n- Register classmates who haven’t signed up", group: "Batch coordinators", pin: false }],
    ["announcements", { title: "Plan your arrival", body: "Check-in starts at 3 PM. Arrive early to meet your batchmates.", group: "Event day", pin: false }],
    ...program.map((title, i): [string, Record<string, unknown>] => ["program", { title, body: "", time: times[i], place: "Saint Peter’s College of Toril" }]),
    ...["Petrean Builders", "Bayabas Bakeshop", "Crossing Pharmacy", "Toril Print Hub", "Batch 2002 Alumni", "Batch 2005 Alumni"].map(
      (title, i): [string, Record<string, unknown>] => ["sponsors", { title, body: "", group: i < 2 ? "Major" : "Supporting" }],
    ),
    ["merchandise", { title: "Take a piece of SPCT home.", body: "Embroidered cap, cotton T-shirt, stainless steel bottle, canvas tote and golf umbrella.", productId: "20000000-0000-4000-8000-000000000001" }],
    ["faqs", { title: "When and where is homecoming?", body: "Sunday, May 16, 2027 at Saint Peter’s College of Toril.", group: "Event" }],
    ["faqs", { title: "Can I register my classmates?", body: "Yes. Please obtain their permission before registering them.", group: "Registration" }],
    ["faqs", { title: "Is there an admission fee?", body: "Admission is free, sponsored by DosMildos, Batch 2002.", group: "Registration" }],
    ["committee", { title: "DosMildos", body: "Batch 2002", group: "Host committee" }],
    ["contact", { title: "Saint Peter’s College of Toril", body: "Toril, Davao City" }],
    ["sharing", { title: "SPCT Grand Alumni Homecoming 2027", body: "Join your fellow Petreans on May 16 at Saint Peter’s College of Toril." }],
  ];
  const position = new Map<string, number>();
  for (const [section, payload] of entries) {
    const at = (position.get(section) ?? 0) + 1;
    position.set(section, at);
    const id = crypto.randomUUID();
    await pg.query("insert into spct_private.content_items (event_id, id, section, position) values ($1, $2, $3, $4)", [EVENT_ID, id, section, at]);
    await pg.query(
      `insert into spct_private.content_versions (event_id, id, item_id, revision, payload, state, publish_at, staff_id)
       values ($1, $2, $3, 1, $4, 'live', now(), $5)`,
      [EVENT_ID, crypto.randomUUID(), id, JSON.stringify(payload), staff.rows[0].id],
    );
  }
}