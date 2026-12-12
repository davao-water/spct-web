-- =====================================================================
-- UPGRADE: adds Payments + Raffle to a database that already ran the
-- first 01_schema.sql (CMS + Attendance, 25 tables).
-- Run this whole file once in Supabase → SQL Editor (once only);
-- it stops and changes nothing if any part fails.
-- Do NOT run this on a database built with the new 01_schema.sql (it already has these).
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- 1. registrants.payment_status: allow refund_pending and refunded
-- ---------------------------------------------------------------------
alter table public.registrants drop constraint if exists registrants_payment_status_check;
alter table public.registrants add constraint registrants_payment_status_check check (payment_status in ('unpaid', 'cash_pending', 'waived', 'pending_verification', 'verified', 'rejected', 'refund_pending', 'refunded'));
comment on column public.registrants.payment_status is 'unpaid | cash_pending | waived | pending_verification | verified | rejected | refund_pending | refunded · kept in step with the latest row in payments by a trigger';

-- ---------------------------------------------------------------------
-- 2. New tables
-- ---------------------------------------------------------------------

-- PAYMENTS

-- Registration window and rules (Admin · System Settings · Registration). One row per event.
create table public.registration_settings (
  event_id               uuid primary key references public.events(id) on delete cascade,
  opens_on               date,
  closes_on              date,
  capacity               integer,
  status                 text not null default 'closed' check (status in ('open', 'paused', 'closed')),
  flag_duplicates        boolean not null default true,
  allow_pay_later        boolean not null default true,
  require_proof          boolean not null default true,
  updated_at             timestamptz not null default now()
);
comment on column public.registration_settings.event_id is 'Event (also the primary key)';
comment on column public.registration_settings.opens_on is 'Registration opens';
comment on column public.registration_settings.closes_on is 'Registration closes';
comment on column public.registration_settings.capacity is 'Maximum registrations';
comment on column public.registration_settings.status is 'open | paused | closed';
comment on column public.registration_settings.flag_duplicates is 'Flag possible duplicates (same email, same mobile, or same name and batch)';
comment on column public.registration_settings.allow_pay_later is 'Registrants can submit payment later from My registration';
comment on column public.registration_settings.require_proof is 'Require proof of payment (cash is always exempt)';
comment on column public.registration_settings.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_registration_settings_updated_at before update on public.registration_settings for each row execute function public.set_updated_at();

-- Accepted payment methods shown on Register · Step 5 (Admin · System Settings · Registration).
create table public.payment_methods (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  code                   text not null check (code in ('gcash', 'maya', 'bank_deposit', 'cash', 'other')),
  account_name           text,
  account_number         text,
  instructions           text,
  requires_proof         boolean not null default true,
  is_active              boolean not null default true,
  sort_order             integer not null default 0,
  unique (event_id, code)
);
comment on column public.payment_methods.id is 'Primary key';
comment on column public.payment_methods.event_id is 'Event this row belongs to';
comment on column public.payment_methods.name is 'Method name shown to registrants';
comment on column public.payment_methods.code is 'gcash | maya | bank_deposit | cash | other';
comment on column public.payment_methods.account_name is 'Account name (or where to pay, for cash)';
comment on column public.payment_methods.account_number is 'Account number as shown publicly (masked) or office hours for cash';
comment on column public.payment_methods.instructions is 'Extra instructions';
comment on column public.payment_methods.requires_proof is 'Registrant must upload a receipt';
comment on column public.payment_methods.is_active is 'Offered on the form';
comment on column public.payment_methods.sort_order is 'Display order';

-- Payment submissions, one per attempt; a rejected payment stays in the history and the registrant submits a new one (Register · Step 5, Admin · Payments, My registration). The latest row sets registrants.payment_status.
create table public.payments (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  registrant_id          uuid not null references public.registrants(id) on delete cascade,
  payment_method_id      uuid not null references public.payment_methods(id) on delete restrict,
  amount_expected        numeric(10,2) not null,
  amount_paid            numeric(10,2) not null check (amount_paid >= 0),
  reference_no           text,
  paid_on                date,
  proof_path             text,
  status                 text not null default 'pending_verification' check (status in ('pending_verification', 'verified', 'rejected', 'refund_pending', 'refunded')),
  submitted_at           timestamptz not null default now(),
  logged_by              uuid references public.staff_users(id) on delete set null,
  reviewed_by            uuid references public.staff_users(id) on delete set null,
  reviewed_at            timestamptz,
  rejection_reason       text,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (status <> 'rejected' or rejection_reason is not null),
  check (status = 'pending_verification' or reviewed_at is not null)
);
comment on column public.payments.id is 'Primary key';
comment on column public.payments.event_id is 'Event this row belongs to';
comment on column public.payments.registrant_id is 'Registration being paid';
comment on column public.payments.payment_method_id is 'Method used';
comment on column public.payments.amount_expected is 'Total due at the time of submission (PHP)';
comment on column public.payments.amount_paid is 'Amount the registrant says they paid (PHP)';
comment on column public.payments.reference_no is 'Transaction / reference number (none for cash)';
comment on column public.payments.paid_on is 'Date paid';
comment on column public.payments.proof_path is 'Receipt image (Storage path, private bucket payment-proofs)';
comment on column public.payments.status is 'pending_verification | verified | rejected | refund_pending | refunded';
comment on column public.payments.submitted_at is 'When it was submitted';
comment on column public.payments.logged_by is 'Staff who logged it (cash at the office); empty = registrant submitted it';
comment on column public.payments.reviewed_by is 'Finance staff who verified or rejected';
comment on column public.payments.reviewed_at is 'When it was reviewed';
comment on column public.payments.rejection_reason is 'Reason emailed to the registrant (required when rejected)';
comment on column public.payments.created_at is 'Row created';
comment on column public.payments.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_payments_updated_at before update on public.payments for each row execute function public.set_updated_at();

-- RAFFLE

-- A draw session and its eligibility rules (Admin · Raffle Control · Draw session).
create table public.raffle_sessions (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  starts_at              timestamptz,
  status                 text not null default 'not_started' check (status in ('not_started', 'live', 'paused', 'ended')),
  operator_id            uuid references public.staff_users(id) on delete set null,
  require_checked_in     boolean not null default true,
  require_payment_verified boolean not null default true,
  guests_eligible        boolean not null default true,
  exclude_previous_winners boolean not null default true,
  display_status         text not null default 'disconnected' check (display_status in ('connected', 'disconnected', 'idle_screen')),
  created_at             timestamptz not null default now()
);
comment on column public.raffle_sessions.id is 'Primary key';
comment on column public.raffle_sessions.event_id is 'Event this row belongs to';
comment on column public.raffle_sessions.name is 'Session name';
comment on column public.raffle_sessions.starts_at is 'Scheduled start';
comment on column public.raffle_sessions.status is 'not_started | live | paused | ended';
comment on column public.raffle_sessions.operator_id is 'Raffle operator';
comment on column public.raffle_sessions.require_checked_in is 'Rule: must be checked in';
comment on column public.raffle_sessions.require_payment_verified is 'Rule: payment verified';
comment on column public.raffle_sessions.guests_eligible is 'Rule: guests of eligible alumni join the pool';
comment on column public.raffle_sessions.exclude_previous_winners is 'Rule: one prize per person';
comment on column public.raffle_sessions.display_status is 'Projector display: connected | disconnected | idle_screen';
comment on column public.raffle_sessions.created_at is 'Row created';

-- Prizes, drawn in draw_order (Admin · Raffle Control · Prizes). Drawn counts come from v_raffle_prize_progress.
create table public.raffle_prizes (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  draw_order             integer not null,
  name                   text not null,
  tier                   text not null default 'minor' check (tier in ('minor', 'major', 'grand')),
  sponsor_id             uuid references public.sponsors(id) on delete set null,
  sponsor_label          text,
  quantity               integer not null default 1 check (quantity > 0),
  image_path             text,
  created_at             timestamptz not null default now(),
  unique (event_id, draw_order)
);
comment on column public.raffle_prizes.id is 'Primary key';
comment on column public.raffle_prizes.event_id is 'Event this row belongs to';
comment on column public.raffle_prizes.draw_order is 'Order prizes are drawn in';
comment on column public.raffle_prizes.name is 'Prize';
comment on column public.raffle_prizes.tier is 'minor | major | grand';
comment on column public.raffle_prizes.sponsor_id is 'Sponsor who donated it (optional)';
comment on column public.raffle_prizes.sponsor_label is 'Sponsor text when not linked, e.g. Gold sponsor';
comment on column public.raffle_prizes.quantity is 'Units to give away';
comment on column public.raffle_prizes.image_path is 'Prize photo for the projector (Storage path)';
comment on column public.raffle_prizes.created_at is 'Row created';

-- Draw history, one row per pick (operator console, Reports · Raffle). A redraw keeps the old row marked redrawn and adds a new one that points back to it.
create table public.raffle_draws (
  id                     uuid primary key default gen_random_uuid(),
  session_id             uuid not null references public.raffle_sessions(id) on delete cascade,
  draw_no                integer not null,
  prize_id               uuid not null references public.raffle_prizes(id) on delete restrict,
  winner_registrant_id   uuid not null references public.registrants(id) on delete restrict,
  winner_guest_id        uuid references public.guests(id) on delete restrict,
  pool_size              integer not null,
  drawn_at               timestamptz not null default now(),
  operator_id            uuid references public.staff_users(id) on delete set null,
  status                 text not null default 'awaiting' check (status in ('awaiting', 'confirmed', 'redrawn')),
  confirmed_at           timestamptz,
  redraw_reason          text,
  replaces_draw_id       uuid references public.raffle_draws(id) on delete set null,
  unique (session_id, draw_no),
  check (status <> 'redrawn' or redraw_reason is not null)
);
comment on column public.raffle_draws.id is 'Primary key';
comment on column public.raffle_draws.session_id is 'Draw session';
comment on column public.raffle_draws.draw_no is 'Draw number in the session';
comment on column public.raffle_draws.prize_id is 'Prize';
comment on column public.raffle_draws.winner_registrant_id is 'Registration of the winner (the alumnus, or the alumnus whose guest won)';
comment on column public.raffle_draws.winner_guest_id is 'Guest who won (empty = the alumnus won)';
comment on column public.raffle_draws.pool_size is 'Eligible participants at draw time';
comment on column public.raffle_draws.drawn_at is 'Draw time';
comment on column public.raffle_draws.operator_id is 'Operator who ran the draw';
comment on column public.raffle_draws.status is 'awaiting | confirmed | redrawn';
comment on column public.raffle_draws.confirmed_at is 'When the winner was confirmed';
comment on column public.raffle_draws.redraw_reason is 'Required when status = redrawn';
comment on column public.raffle_draws.replaces_draw_id is 'The redrawn draw this one replaces';

-- ---------------------------------------------------------------------
-- 3. Indexes, one-prize-per-person rule, payment → registrant sync
-- ---------------------------------------------------------------------
create index on public.payments (registrant_id, submitted_at desc);
create index on public.payments (event_id, status, submitted_at);
create index on public.raffle_draws (prize_id);
-- one prize per person (redrawn picks don't count)
create unique index raffle_one_win_per_alumnus on public.raffle_draws (session_id, winner_registrant_id) where winner_guest_id is null and status <> 'redrawn';
create unique index raffle_one_win_per_guest   on public.raffle_draws (session_id, winner_guest_id)      where winner_guest_id is not null and status <> 'redrawn';

-- ---------------------------------------------------------------------
-- PAYMENT → REGISTRANT SYNC
-- The newest payment submission sets registrants.payment_status, and a
-- verified payment confirms a pending registration.
-- ---------------------------------------------------------------------
create or replace function public.sync_registrant_payment_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.registrants r
     set payment_status = new.status,
         registration_status = case when new.status = 'verified' and r.registration_status = 'pending'
                                    then 'confirmed' else r.registration_status end
   where r.id = new.registrant_id
     and new.id = (select p.id from public.payments p
                    where p.registrant_id = new.registrant_id
                    order by p.submitted_at desc, p.created_at desc limit 1);
  return null;
end $$;
create trigger trg_payments_sync_registrant after insert or update of status on public.payments
  for each row execute function public.sync_registrant_payment_status();

-- ---------------------------------------------------------------------
-- PAYMENT VIEWS
-- ---------------------------------------------------------------------

-- Admin · Payments queue (oldest first) with expected vs paid
create or replace view public.v_payment_queue with (security_invoker = true) as
select p.id as payment_id, p.event_id, p.status, p.submitted_at,
       r.registration_no, r.first_name || ' ' || r.last_name as registrant, b.year as batch,
       m.name as method, p.reference_no, p.paid_on, p.proof_path is not null as has_proof,
       p.amount_expected, p.amount_paid, p.amount_expected - p.amount_paid as short_by
from public.payments p
join public.registrants r     on r.id = p.registrant_id
join public.batches b         on b.id = r.batch_id
join public.payment_methods m on m.id = p.payment_method_id;

-- Reports · Payments: by status
create or replace view public.v_payments_by_status with (security_invoker = true) as
select event_id, status, count(*) as payments, sum(amount_paid) as amount
from public.payments group by event_id, status;

-- Reports · Payments: verified amount by method
create or replace view public.v_payments_by_method with (security_invoker = true) as
select p.event_id, m.name as method, count(*) as payments, sum(p.amount_paid) as verified_amount
from public.payments p join public.payment_methods m on m.id = p.payment_method_id
where p.status = 'verified'
group by p.event_id, m.name;

-- ---------------------------------------------------------------------
-- RAFFLE VIEWS
-- ---------------------------------------------------------------------

-- Who can still win in each session, following the session's rules
create or replace view public.v_raffle_eligible_pool with (security_invoker = true) as
select s.id as session_id, r.id as registrant_id, null::uuid as guest_id, 'alumni' as attendee_type,
       r.first_name || ' ' || r.last_name as name, b.label as batch, r.registration_no
from public.raffle_sessions s
join public.registrants r on r.event_id = s.event_id
join public.batches b     on b.id = r.batch_id
where r.raffle_eligible and r.registration_status <> 'cancelled'
  and (not s.require_payment_verified or r.payment_status in ('verified', 'waived'))
  and (not s.require_checked_in or exists (select 1 from public.check_ins c where c.registrant_id = r.id and c.guest_id is null))
  and (not s.exclude_previous_winners or not exists (select 1 from public.raffle_draws d
        where d.session_id = s.id and d.winner_registrant_id = r.id and d.winner_guest_id is null and d.status <> 'redrawn'))
union all
select s.id, r.id, g.id, 'guest', g.full_name, b.label, r.registration_no
from public.raffle_sessions s
join public.registrants r on r.event_id = s.event_id
join public.batches b     on b.id = r.batch_id
join public.guests g      on g.registrant_id = r.id
where s.guests_eligible and g.raffle_eligible and r.registration_status <> 'cancelled'
  and (not s.require_payment_verified or r.payment_status in ('verified', 'waived'))
  and (not s.require_checked_in or exists (select 1 from public.check_ins c where c.guest_id = g.id))
  and (not s.exclude_previous_winners or not exists (select 1 from public.raffle_draws d
        where d.session_id = s.id and d.winner_guest_id = g.id and d.status <> 'redrawn'));

-- Prizes · drawn / remaining
create or replace view public.v_raffle_prize_progress with (security_invoker = true) as
select p.id as prize_id, p.event_id, p.draw_order, p.name, p.tier, p.quantity,
       count(d.id) filter (where d.status in ('awaiting', 'confirmed')) as drawn,
       count(d.id) filter (where d.status = 'confirmed')                as confirmed,
       p.quantity - count(d.id) filter (where d.status in ('awaiting', 'confirmed')) as remaining
from public.raffle_prizes p
left join public.raffle_draws d on d.prize_id = p.id
group by p.id;

-- Reports · Raffle: draw history with winner names
create or replace view public.v_raffle_draw_history with (security_invoker = true) as
select d.session_id, d.draw_no, p.name as prize,
       coalesce(g.full_name, r.first_name || ' ' || r.last_name) as winner,
       case when g.id is null then 'alumni' else 'guest' end as winner_type,
       b.year as batch, r.registration_no, d.drawn_at, d.pool_size, d.status, d.redraw_reason,
       rd.draw_no as replaces_draw_no, s.full_name as operator
from public.raffle_draws d
join public.raffle_prizes p  on p.id = d.prize_id
join public.registrants r    on r.id = d.winner_registrant_id
join public.batches b        on b.id = r.batch_id
left join public.guests g    on g.id = d.winner_guest_id
left join public.raffle_draws rd on rd.id = d.replaces_draw_id
left join public.staff_users s   on s.id = d.operator_id;

-- ---------------------------------------------------------------------
-- 4. Row Level Security for the new tables
-- ---------------------------------------------------------------------

alter table public.registration_settings enable row level security;
create policy "registration_settings: staff read" on public.registration_settings for select to authenticated using (public.has_permission('system','view'));
create policy "registration_settings: staff write" on public.registration_settings for all to authenticated using (public.has_permission('system','edit')) with check (public.has_permission('system','edit'));
create policy "registration_settings: public read" on public.registration_settings for select to anon, authenticated using (true);

alter table public.payment_methods enable row level security;
create policy "payment_methods: staff read" on public.payment_methods for select to authenticated using (public.has_permission('payments','view'));
create policy "payment_methods: staff write" on public.payment_methods for all to authenticated using (public.has_permission('payments','edit')) with check (public.has_permission('payments','edit'));
create policy "payment_methods: public read" on public.payment_methods for select to anon, authenticated using (is_active);

alter table public.payments enable row level security;
create policy "payments: staff read" on public.payments for select to authenticated using (public.has_permission('payments','view'));
create policy "payments: staff write" on public.payments for all to authenticated using (public.has_permission('payments','edit')) with check (public.has_permission('payments','edit'));

alter table public.raffle_sessions enable row level security;
create policy "raffle_sessions: staff read" on public.raffle_sessions for select to authenticated using (public.has_permission('raffle','view'));
create policy "raffle_sessions: staff write" on public.raffle_sessions for all to authenticated using (public.has_permission('raffle','edit')) with check (public.has_permission('raffle','edit'));

alter table public.raffle_prizes enable row level security;
create policy "raffle_prizes: staff read" on public.raffle_prizes for select to authenticated using (public.has_permission('raffle','view'));
create policy "raffle_prizes: staff write" on public.raffle_prizes for all to authenticated using (public.has_permission('raffle','edit')) with check (public.has_permission('raffle','edit'));
create policy "raffle_prizes: public read" on public.raffle_prizes for select to anon, authenticated using (true);

alter table public.raffle_draws enable row level security;
create policy "raffle_draws: staff read" on public.raffle_draws for select to authenticated using (public.has_permission('raffle','view'));
create policy "raffle_draws: staff write" on public.raffle_draws for all to authenticated using (public.has_permission('raffle','edit')) with check (public.has_permission('raffle','edit'));

commit;
