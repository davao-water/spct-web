// One-time, owner-run setup for the cloud DEVELOPMENT project. Run with Node 24 (it runs .ts directly):
//
//   node --env-file=.env.development.local scripts/spct-admin.ts invite <email> "<Display name>" [role]
//   node --env-file=.env.development.local scripts/spct-admin.ts rehearsal on|off
//   node --env-file=.env.development.local scripts/spct-admin.ts status
//
// Needs SPCT_OWNER_URL (the postgres owner connection string, session mode) and SPCT_LOOKUP_KEY
// (the same key the API uses). Never point it at production without the committee's approval.
import postgres from "postgres";
import { fromB64, hmac } from "../supabase/functions/_shared/spct/crypto.ts";
import { PG_TYPES } from "../supabase/functions/_shared/spct/db.ts";
import { normalizeEmail } from "../supabase/functions/_shared/spct/normalize.ts";

const EVENT_SLUG = process.env.SPCT_EVENT_SLUG ?? "homecoming-2027";
const ROLES = [
  "super_administrator", "event_administrator", "registration_committee", "attendance_committee", "cashier",
  "releasing_committee", "raffle_committee", "content_manager", "batch_coordinator", "auditor",
];

function need(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

const sql = postgres(need("SPCT_OWNER_URL"), { max: 1, prepare: false, types: PG_TYPES });

async function eventId(): Promise<string> {
  const [row] = await sql<{ id: string }[]>`select id from spct_private.events where slug = ${EVENT_SLUG}`;
  if (!row) throw new Error(`No event ${EVENT_SLUG}. Apply the migrations first.`);
  return row.id;
}

/**
 * Adds an invited staff member with a role in the event. They then get a Supabase Auth invitation
 * (Dashboard → Authentication → Users → Invite) for the same email; their first login links the account.
 */
async function invite(email: string, name: string, role: string) {
  if (!ROLES.includes(role)) throw new Error(`Role must be one of: ${ROLES.join(", ")}`);
  if (role === "batch_coordinator") throw new Error("Batch coordinators need a batch year; add them from the app later.");
  const id = await eventId();
  const key = await hmac(fromB64(need("SPCT_LOOKUP_KEY")), `email:${normalizeEmail(email)}`);
  await sql.begin(async (tx) => {
    const [existing] = await tx<{ id: string }[]>`select id from spct_private.staff where email_key = ${key}`;
    const staffId = existing?.id ?? crypto.randomUUID();
    if (!existing) {
      await tx`insert into spct_private.staff (id, email_key, display_name, status) values (${staffId}, ${key}, ${name}, 'invited')`;
    }
    await tx`insert into spct_private.assignments (event_id, id, staff_id, role_code)
             values (${id}, ${crypto.randomUUID()}, ${staffId}, ${role})
             on conflict do nothing`;
  });
  console.log(`Invited ${name} as ${role}. Now invite ${email} in Supabase Auth; their first login links the account.`);
}

/** Opens or closes the event for a rehearsal with synthetic people. The production event stays a draft until approved. */
async function rehearsal(on: boolean) {
  const id = await eventId();
  if (on) {
    await sql`update spct_private.events set state = 'live',
      settings = settings || '{"online":true,"walk":true,"gate":true,"sales":true,"payment_methods":["cash","gcash","bank"],"draw":true,"wall":true,"consent_version":"draft-1"}'::jsonb, version = version + 1
      where id = ${id}`;
  } else {
    await sql`update spct_private.events set state = 'draft',
      settings = settings || '{"online":false,"walk":false,"gate":false,"sales":false,"draw":false,"wall":false}'::jsonb, version = version + 1
      where id = ${id}`;
  }
  console.log(`Rehearsal ${on ? "on: registration, walk-ins, the gate, merchandise sales, the raffle and the venue display are open; list products, count stock and add prizes in the app" : "off: the event is a closed draft again"}.`);
}

async function status() {
  const id = await eventId();
  const [e] = await sql<{ state: string; settings: Record<string, unknown> }[]>`select state, settings from spct_private.events where id = ${id}`;
  const [c] = await sql<{ groups: number; people: number; staff: number }[]>`
    select (select count(*)::int from spct_private.registration_groups where event_id = ${id}) groups,
           (select count(*)::int from spct_private.attendees where event_id = ${id}) people,
           (select count(*)::int from spct_private.staff) staff`;
  console.log({ event: EVENT_SLUG, state: e.state, online: e.settings.online, walk: e.settings.walk, gate: e.settings.gate, ...c });
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === "invite" && args[0] && args[1]) await invite(args[0], args[1], args[2] ?? "super_administrator");
  else if (command === "rehearsal" && (args[0] === "on" || args[0] === "off")) await rehearsal(args[0] === "on");
  else if (command === "status") await status();
  else console.log('Usage: spct-admin.ts invite <email> "<name>" [role] | rehearsal on|off | status');
} finally {
  await sql.end();
}
