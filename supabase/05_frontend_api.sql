-- =====================================================================
-- 05 · FRONT-END API
-- What the spct-web app calls. Run once in Supabase → SQL Editor, after
-- 01_schema.sql (or 01 + 03_upgrade). Safe to run again: every step
-- checks what is already there.
--
-- Adds:
--   1. Columns the screens show (host batch, pillars, shirt size, consents…)
--   2. Registrant sessions (the token behind "My Registration" links)
--   3. Staff notifications
--   4. Storage buckets for receipts and public images
--   5. Functions the app calls with supabase.rpc():
--        public_*  — the public site; anyone may call them
--        staff_*/admin_* — the staff app; signed-in staff only, checked
--                          against the Roles matrix (role_permissions)
--
-- Errors use PostgREST's PTxxx codes, so a call fails with that HTTP
-- status (401 = sign in again, 403 = not allowed, 400/409 = fix and retry).
-- =====================================================================
begin;

create schema if not exists app_private;
revoke all on schema app_private from public;

-- ---------------------------------------------------------------------
-- 1. COLUMNS
-- ---------------------------------------------------------------------
alter table public.events
  add column if not exists title          text,
  add column if not exists venue_area     text,
  add column if not exists host_name      text,
  add column if not exists host_batch     integer,
  add column if not exists host_logo_url  text,
  add column if not exists pillars        text[] not null default '{}',
  add column if not exists gates_open     boolean not null default false;
comment on column public.events.title is 'Public title, e.g. SPCT 74th Grand Alumni Homecoming (falls back to name)';
comment on column public.events.venue_area is 'Second venue line, e.g. Saint Peter’s College of Toril, Toril, Davao City';
comment on column public.events.host_name is 'Host batch name shown with its logo in the hero';
comment on column public.events.host_batch is 'Host batch year';
comment on column public.events.host_logo_url is 'Host batch logo (Storage path in a public bucket, or a URL)';
comment on column public.events.pillars is 'The poster’s call under the motto, e.g. {Balik.,Magkita.,Magsadya.}';
comment on column public.events.gates_open is 'Check-in gates are open (event day)';

alter table public.registration_types add column if not exists code text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'registration_types_code_check') then
    alter table public.registration_types add constraint registration_types_code_check check (code in ('solo', 'guest', 'family', 'comp'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'registration_types_event_code_key') then
    alter table public.registration_types add constraint registration_types_event_code_key unique (event_id, code);
  end if;
end $$;
comment on column public.registration_types.code is 'Key the app uses: solo | guest | family | comp';

alter table public.registrants
  add column if not exists suffix           text,
  add column if not exists shirt_size       text,
  add column if not exists meal             text,
  add column if not exists consent_privacy  boolean not null default false,
  add column if not exists consent_terms    boolean not null default false,
  add column if not exists consent_data     boolean not null default false;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'registrants_meal_check') then
    alter table public.registrants add constraint registrants_meal_check check (meal in ('regular', 'vegetarian', 'no_pork'));
  end if;
end $$;
comment on column public.registrants.suffix is 'Name suffix, e.g. Jr.';
comment on column public.registrants.shirt_size is 'Event shirt size';
comment on column public.registrants.meal is 'regular | vegetarian | no_pork';
comment on column public.registrants.consent_privacy is 'Agreed to the privacy notice';
comment on column public.registrants.consent_terms is 'Agreed to the event terms';
comment on column public.registrants.consent_data is 'Agreed to data processing';

alter table public.payment_methods
  add column if not exists hint        text,
  add column if not exists copy_value  text,
  add column if not exists image_url   text,
  add column if not exists image_label text;
comment on column public.payment_methods.hint is 'Short note, e.g. Instant, 1–2 days';
comment on column public.payment_methods.copy_value is 'What the Copy button puts on the clipboard (defaults to account_number)';
comment on column public.payment_methods.image_url is 'Merchant QR or map image (Storage path or URL)';
comment on column public.payment_methods.image_label is 'Label on the image tile, e.g. GCASH QR';

alter table public.staff_users add column if not exists notifications_read_at timestamptz;
comment on column public.staff_users.notifications_read_at is 'Notifications up to this time count as read';

-- Sample event (from 02_seed_data / the CSVs): fill the new fields the way the app shows them.
update public.events set
  title = coalesce(title, 'SPCT 74th Grand Alumni Homecoming'),
  venue_area = coalesce(venue_area, 'Saint Peter’s College of Toril, Toril, Davao City'),
  host_name = coalesce(host_name, 'Dosmildos Petreans'),
  host_batch = coalesce(host_batch, 2002),
  pillars = case when pillars = '{}' then array['Balik.', 'Magkita.', 'Magsadya.'] else pillars end,
  gates_open = true
where id = '10000000-0000-4000-8000-000000000001';
update public.registration_types set code = case name
    when 'Alumni Only' then 'solo' when 'Alumni + Guest' then 'guest'
    when 'Alumni + Family' then 'family' when 'Complimentary' then 'comp' end
where code is null and name in ('Alumni Only', 'Alumni + Guest', 'Alumni + Family', 'Complimentary');
update public.payment_methods set
  hint = coalesce(hint, case code when 'gcash' then 'Instant' when 'maya' then 'Instant' when 'bank_deposit' then '1–2 days' when 'cash' then 'Alumni office' end),
  image_label = coalesce(image_label, case code when 'gcash' then 'GCASH QR' when 'maya' then 'MAYA QR' when 'bank_deposit' then 'BANK DETAILS' when 'cash' then 'OFFICE MAP' end)
where event_id = '10000000-0000-4000-8000-000000000001';
-- The sample image paths point at files that were never uploaded; clear them so no broken images show.
update public.announcements set cover_image_url = null
where id::text like '23000000-0000-4000-8000-%' and cover_image_url like 'announcements/%';
update public.sponsors set logo_url = null
where id::text like '26000000-0000-4000-8000-%' and logo_url like 'sponsors/%';
update public.events set logo_url = null
where id = '10000000-0000-4000-8000-000000000001' and logo_url = 'branding/spct-seal.png';

-- ---------------------------------------------------------------------
-- 2. REGISTRANT SESSIONS
-- The emailed "My Registration" link and the session after registering.
-- Only a SHA-256 hash is stored; the token itself is never kept.
-- ---------------------------------------------------------------------
create table if not exists public.registrant_access_tokens (
  id             uuid primary key default gen_random_uuid(),
  registrant_id  uuid not null references public.registrants(id) on delete cascade,
  token_hash     text not null unique,
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null default now() + interval '90 days',
  revoked_at     timestamptz
);
comment on table public.registrant_access_tokens is 'Sessions that open a registrant''s own record. Read only through the public_* functions.';
create index if not exists registrant_access_tokens_registrant_idx on public.registrant_access_tokens (registrant_id);
alter table public.registrant_access_tokens enable row level security;
-- No policies on purpose: nobody reads this table directly.

-- ---------------------------------------------------------------------
-- 3. STAFF NOTIFICATIONS
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid references public.events(id) on delete cascade,
  title       text not null,
  body        text,
  created_at  timestamptz not null default now()
);
comment on table public.notifications is 'Bell notifications for the staff app. Read state is per staff member (staff_users.notifications_read_at).';
create index if not exists notifications_created_idx on public.notifications (created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "notifications: staff read" on public.notifications;
create policy "notifications: staff read" on public.notifications for select to authenticated
  using (exists (select 1 from public.staff_users s where s.auth_user_id = auth.uid() and s.status = 'active'));

-- ---------------------------------------------------------------------
-- HELPERS (schema app_private: not callable from the app)
-- ---------------------------------------------------------------------
create or replace function app_private.fail(p_status integer, p_message text) returns void
language plpgsql as $$
begin
  raise exception using errcode = 'PT' || p_status::text, message = p_message;
end $$;

create or replace function app_private.peso(p numeric) returns text
language sql immutable as $$
  select '₱' || case when p = trunc(p) then to_char(p, 'FM999,999,990') else to_char(p, 'FM999,999,990.00') end
$$;

create or replace function app_private.short_date(p date) returns text
language sql immutable as $$ select to_char(p, 'FMDD Mon YYYY') $$;

create or replace function app_private.mask_email(p text) returns text
language sql immutable as $$
  select left(split_part(p, '@', 1), 1) || '••••@' || split_part(p, '@', 2)
$$;

create or replace function app_private.fe_method(p_code text) returns text
language sql immutable as $$
  select case p_code when 'gcash' then 'GCash' when 'maya' then 'Maya' when 'bank_deposit' then 'Bank' when 'cash' then 'Cash' end
$$;

create or replace function app_private.db_method(p_method text) returns text
language sql immutable as $$
  select case lower(p_method) when 'gcash' then 'gcash' when 'maya' then 'maya' when 'bank' then 'bank_deposit'
                              when 'bank_deposit' then 'bank_deposit' when 'cash' then 'cash' end
$$;

create or replace function app_private.db_choice(p text) returns text
language sql immutable as $$
  -- "Spouse/Partner" → spouse_partner, "No pork" → no_pork, "Senior High School" → senior_high_school
  select nullif(trim(both '_' from regexp_replace(lower(coalesce(p, '')), '[^a-z]+', '_', 'g')), '')
$$;

create or replace function app_private.db_department(p text) returns text
language sql immutable as $$
  select case app_private.db_choice(p)
    when 'elementary' then 'elementary' when 'high_school' then 'high_school'
    when 'senior_high_school' then 'senior_high' when 'senior_high' then 'senior_high'
    when 'college' then 'college' end
$$;

create or replace function app_private.fe_meal(p text) returns text
language sql immutable as $$
  select case p when 'regular' then 'Regular' when 'vegetarian' then 'Vegetarian' when 'no_pork' then 'No pork' end
$$;

/** "2027-12-11T15:00:00+08:00", or a bare date while the time isn't set. */
create or replace function app_private.starts_at(p_date date, p_time time) returns text
language sql immutable as $$
  select case when p_time is null then to_char(p_date, 'YYYY-MM-DD')
              else to_char(p_date, 'YYYY-MM-DD') || 'T' || to_char(p_time, 'HH24:MI:SS') || '+08:00' end
$$;

create or replace function app_private.iso(p timestamptz) returns text
language sql stable as $$ select to_char(p at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') $$;

create or replace function app_private.full_name(r public.registrants) returns text
language sql immutable as $$
  select regexp_replace(concat_ws(' ', r.first_name, nullif(r.middle_name, ''), r.last_name, nullif(nullif(r.suffix, ''), '—')), '\s+', ' ', 'g')
$$;

/** The app's registrant status: checked_in, verified, rejected or pending_verification. */
create or replace function app_private.fe_status(p_registrant_id uuid) returns text
language sql stable as $$
  select case
    when exists (select 1 from public.check_ins c where c.registrant_id = r.id and c.guest_id is null) then 'checked_in'
    when r.payment_status in ('verified', 'waived') then 'verified'
    when r.payment_status = 'rejected' then 'rejected'
    else 'pending_verification' end
  from public.registrants r where r.id = p_registrant_id
$$;

create or replace function app_private.new_token(p_registrant_id uuid) returns text
language plpgsql as $$
declare v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into public.registrant_access_tokens (registrant_id, token_hash)
  values (p_registrant_id, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'));
  return v_token;
end $$;

/** The registrant a session token belongs to, or a 401. */
create or replace function app_private.token_registrant(p_token text) returns uuid
language plpgsql stable as $$
declare v_id uuid;
begin
  select t.registrant_id into v_id
  from public.registrant_access_tokens t
  join public.registrants r on r.id = t.registrant_id
  where t.token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and t.revoked_at is null and t.expires_at > now()
    and r.registration_status <> 'cancelled';
  if v_id is null then
    perform app_private.fail(401, 'Your sign-in link has expired. Ask for a new one.');
  end if;
  return v_id;
end $$;

/** The signed-in staff member, or a 401/403. */
create or replace function app_private.current_staff() returns public.staff_users
language plpgsql stable as $$
declare v_staff public.staff_users;
begin
  if auth.uid() is null then perform app_private.fail(401, 'Sign in to continue.'); end if;
  select * into v_staff from public.staff_users where auth_user_id = auth.uid() and status = 'active';
  if v_staff.id is null then perform app_private.fail(403, 'This account isn''t on the event team.'); end if;
  return v_staff;
end $$;

create or replace function app_private.require(p_module text, p_level text) returns public.staff_users
language plpgsql stable as $$
declare v_staff public.staff_users := app_private.current_staff();
begin
  if not public.has_permission(p_module, p_level) then
    perform app_private.fail(403, 'Your role can''t ' || case p_level when 'edit' then 'change' else 'see' end || ' ' || p_module || '.');
  end if;
  return v_staff;
end $$;

/** The event the public site shows: the current one, else the latest published. */
create or replace function app_private.public_event() returns public.events
language sql stable as $$
  select * from public.events where status <> 'draft'
  order by (status = 'current') desc, event_date desc limit 1
$$;

/** A registrant's own record, as My Registration and the pass show it. */
create or replace function app_private.mine(p_registrant_id uuid) returns jsonb
language plpgsql stable as $$
declare
  r public.registrants;
  e public.events;
  t public.registration_types;
  p public.payments;
  v_status text;
  v_paid numeric := 0;
begin
  select * into r from public.registrants where id = p_registrant_id;
  select * into e from public.events where id = r.event_id;
  select * into t from public.registration_types where id = r.registration_type_id;
  select * into p from public.payments where registrant_id = r.id order by submitted_at desc, created_at desc limit 1;

  v_status := case
    when r.payment_status in ('verified', 'waived') then 'verified'
    when r.payment_status = 'rejected' then 'rejected'
    when r.payment_status = 'pending_verification' then 'pending'
    else 'unpaid' end;
  v_paid := case v_status
    when 'verified' then r.total_amount
    when 'pending' then coalesce(p.amount_paid, 0)
    when 'rejected' then coalesce(p.amount_paid, 0)
    else 0 end;

  return jsonb_build_object(
    'referenceNo', r.registration_no,
    'firstName', r.first_name,
    'fullName', app_private.full_name(r),
    'email', r.email,
    'maskedEmail', app_private.mask_email(r.email),
    'phone', coalesce(r.mobile, ''),
    'city', coalesce(r.city, ''),
    'batch', (select b.year from public.batches b where b.id = r.batch_id),
    'typeName', t.name,
    'guests', coalesce((select jsonb_agg(g.full_name order by g.created_at, g.full_name) from public.guests g where g.registrant_id = r.id), '[]'::jsonb),
    'amountDue', r.total_amount,
    'amountPaid', v_paid,
    'method', case when v_status = 'unpaid' then null else
                (select app_private.fe_method(m.code) from public.payment_methods m where m.id = p.payment_method_id) end,
    'paymentStatus', v_status,
    'staffNote', case when v_status = 'rejected' then p.rejection_reason end,
    'checkedIn', exists (select 1 from public.check_ins c where c.registrant_id = r.id and c.guest_id is null),
    'event', jsonb_build_object(
      'title', coalesce(e.title, e.name),
      'theme', coalesce(e.theme, ''),
      'startsAt', app_private.starts_at(e.event_date, e.start_time),
      'venue', coalesce(e.venue_name, ''),
      'venueArea', coalesce(e.venue_area, e.venue_address, ''),
      'motto', coalesce(e.slogan, ''))
  );
end $$;

/** One row of the staff registrants table. */
create or replace function app_private.list_item(p_registrant_id uuid) returns jsonb
language plpgsql stable as $$
declare
  r public.registrants;
  p public.payments;
  v_pending uuid;
  v_gate text;
  v_checked_at timestamptz;
begin
  select * into r from public.registrants where id = p_registrant_id;
  select * into p from public.payments where registrant_id = r.id order by submitted_at desc, created_at desc limit 1;
  select pp.id into v_pending from public.payments pp
    where pp.registrant_id = r.id and pp.status = 'pending_verification' order by pp.submitted_at limit 1;
  select g.name, c.checked_in_at into v_gate, v_checked_at from public.check_ins c
    left join public.checkin_gates g on g.id = c.gate_id
    where c.registrant_id = r.id and c.guest_id is null;

  return jsonb_build_object(
    'id', r.id,
    'referenceNo', r.registration_no,
    'fullName', app_private.full_name(r),
    'batch', (select b.year from public.batches b where b.id = r.batch_id),
    'type', (select t.name from public.registration_types t where t.id = r.registration_type_id),
    -- No payment yet: shown as Cash, the way it will most likely be settled.
    'method', coalesce((select app_private.fe_method(m.code) from public.payment_methods m where m.id = p.payment_method_id), 'Cash'),
    'amount', coalesce(p.amount_paid, r.total_amount),
    'status', app_private.fe_status(r.id),
    'updatedAt', app_private.iso(greatest(r.updated_at, p.updated_at, v_checked_at)),
    'gate', case when v_checked_at is not null then coalesce(v_gate, 'Desk') end,
    'note', case when r.payment_status = 'rejected' then p.rejection_reason end,
    'proofId', v_pending
  );
end $$;

revoke all on all functions in schema app_private from public;

-- ---------------------------------------------------------------------
-- NOTIFICATION TRIGGERS
-- ---------------------------------------------------------------------
create or replace function app_private.notify_new_registration() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (event_id, title, body)
  values (new.event_id, 'New registration',
          app_private.full_name(new) || ' · Batch ' || coalesce((select year::text from public.batches where id = new.batch_id), '?'));
  return null;
end $$;
drop trigger if exists trg_registrants_notify on public.registrants;
create trigger trg_registrants_notify after insert on public.registrants
  for each row execute function app_private.notify_new_registration();

create or replace function app_private.notify_new_payment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'pending_verification' then
    insert into public.notifications (event_id, title, body)
    select new.event_id, 'Payment to verify',
           app_private.full_name(r) || ' sent ' || app_private.peso(new.amount_paid)
    from public.registrants r where r.id = new.registrant_id;
  end if;
  return null;
end $$;
drop trigger if exists trg_payments_notify on public.payments;
create trigger trg_payments_notify after insert on public.payments
  for each row execute function app_private.notify_new_payment();

-- =====================================================================
-- PUBLIC SITE FUNCTIONS (anyone)
-- =====================================================================

/** Everything the public site shows, in one call. */
create or replace function public.public_site() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
  s public.registration_settings;
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;
  select * into s from public.registration_settings where event_id = e.id;

  return jsonb_build_object(
    'eventId', e.id,
    'title', coalesce(e.title, e.name),
    'theme', coalesce(e.theme, ''),
    'motto', coalesce(e.slogan, ''),
    'host', case when e.host_name is not null then
              jsonb_build_object('name', e.host_name, 'batch', e.host_batch, 'logoUrl', e.host_logo_url) end,
    'pillars', to_jsonb(e.pillars),
    'startsAt', app_private.starts_at(e.event_date, e.start_time),
    'venue', coalesce(e.venue_name, ''),
    'venueArea', coalesce(e.venue_area, ''),
    'address', coalesce(e.venue_address, ''),
    'registrationClosesAt', to_char(coalesce(s.closes_on, e.payment_deadline, e.event_date), 'YYYY-MM-DD') || 'T23:59:00+08:00',
    'contactEmail', coalesce(e.contact_email, ''),
    'types', coalesce((select jsonb_agg(jsonb_build_object(
        'id', coalesce(t.code, t.id::text), 'name', t.name, 'sub', coalesce(t.description, ''),
        'fee', t.base_fee, 'maxGuests', t.max_guests, 'guestFee', t.guest_fee, 'available', t.is_available)
        order by t.sort_order) from public.registration_types t where t.event_id = e.id), '[]'::jsonb),
    'payTo', coalesce((select jsonb_agg(jsonb_build_object(
        'method', app_private.fe_method(m.code), 'name', m.name, 'hint', coalesce(m.hint, ''),
        'accountName', coalesce(m.account_name, ''), 'accountNo', coalesce(m.account_number, ''),
        'copyValue', coalesce(m.copy_value, m.account_number, ''), 'imageUrl', m.image_url,
        'imageLabel', coalesce(m.image_label, upper(m.name)))
        order by m.sort_order) from public.payment_methods m
        where m.event_id = e.id and m.is_active and m.code <> 'other'), '[]'::jsonb),
    'stats', (select jsonb_build_object(
        'registered', count(*),
        'batches', count(distinct r.batch_id),
        'guests', (select count(*) from public.guests g join public.registrants r2 on r2.id = g.registrant_id
                   where r2.event_id = e.id and r2.registration_status <> 'cancelled'))
        from public.registrants r where r.event_id = e.id and r.registration_status <> 'cancelled'),
    'topBatches', coalesce((select jsonb_agg(jsonb_build_object('batch', x.year, 'alumni', x.n) order by x.n desc, x.year desc)
        from (select b.year, count(*) n from public.registrants r join public.batches b on b.id = r.batch_id
              where r.event_id = e.id and r.registration_status <> 'cancelled'
              group by b.year order by count(*) desc, b.year desc limit 3) x), '[]'::jsonb),
    'program', coalesce((select jsonb_agg(jsonb_build_object(
        'time', to_char(p.start_time, 'FMHH12:MI AM'), 'title', p.title, 'place', coalesce(p.location, ''))
        order by p.sort_order, p.start_time) from public.program_items p
        where p.event_id = e.id and p.status <> 'cancelled'), '[]'::jsonb),
    'news', coalesce((select jsonb_agg(n.item order by n.at desc) from (
        select a.publish_at at, jsonb_build_object(
          'id', a.id, 'tag', case c.slug when 'important' then 'IMPORTANT' when 'registration' then 'REGISTRATION' when 'program' then 'PROGRAM' else 'NEWS' end, 'title', a.title,
          'date', to_char(a.publish_at at time zone 'Asia/Manila', 'YYYY-MM-DD'),
          'excerpt', coalesce(a.summary, ''), 'imageUrl', a.cover_image_url) item
        from public.announcements a left join public.announcement_categories c on c.id = a.category_id
        where a.event_id = e.id and a.status in ('published', 'scheduled') and a.publish_at <= now()
        order by a.publish_at desc limit 3) n), '[]'::jsonb),
    'sponsors', coalesce((select jsonb_agg(jsonb_build_object('id', sp.id, 'name', sp.name, 'logoUrl', sp.logo_url)
        order by st.sort_order, sp.sort_order) from public.sponsors sp join public.sponsor_tiers st on st.id = sp.tier_id
        where sp.event_id = e.id and sp.is_visible), '[]'::jsonb),
    -- Every graduation year up to the event's, newest first; a missing batch row is made on registering.
    'batches', (select jsonb_agg(y order by y desc) from generate_series(1950, extract(year from e.event_date)::int) y)
  );
end $$;

/** Whether this email already registered for the event (the "possible duplicate" warning). */
create or replace function public.public_check_duplicate(p_event_id uuid, p_email text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('possibleDuplicate', exists (
    select 1 from public.registrants r
    where r.event_id = p_event_id and lower(r.email) = lower(trim(p_email)) and r.registration_status <> 'cancelled'))
$$;

/** Saves a payment report for a registrant (from the form or My Registration). */
create or replace function app_private.add_payment(p_registrant_id uuid, p_payment jsonb) returns void
language plpgsql as $$
declare
  r public.registrants;
  v_method uuid;
  v_code text := app_private.db_method(p_payment->>'method');
  v_proof text := nullif(p_payment->>'proofPath', '');
begin
  select * into r from public.registrants where id = p_registrant_id;
  if v_code is null or v_code = 'cash' then
    perform app_private.fail(400, 'Cash is paid at the alumni office; staff record it there.');
  end if;
  select id into v_method from public.payment_methods
   where event_id = r.event_id and code = v_code and is_active;
  if v_method is null then perform app_private.fail(400, 'That payment method isn''t offered.'); end if;
  if coalesce((p_payment->>'amount')::numeric, 0) <= 0 then perform app_private.fail(400, 'Enter the amount you paid.'); end if;
  if coalesce(trim(p_payment->>'reference'), '') = '' then perform app_private.fail(400, 'Enter the reference number.'); end if;
  if v_proof is not null and v_proof not like 'incoming/%' then perform app_private.fail(400, 'That receipt upload isn''t valid.'); end if;

  -- A new report replaces one still waiting, so staff only see the latest.
  update public.payments set status = 'rejected', reviewed_at = now(), rejection_reason = 'Replaced by a newer payment report.'
   where registrant_id = r.id and status = 'pending_verification';

  insert into public.payments (event_id, registrant_id, payment_method_id, amount_expected, amount_paid,
                               reference_no, paid_on, proof_path, status)
  values (r.event_id, r.id, v_method, r.total_amount, (p_payment->>'amount')::numeric,
          trim(p_payment->>'reference'), ((p_payment->>'paidOn')::timestamptz at time zone 'Asia/Manila')::date,
          v_proof, 'pending_verification');
end $$;
revoke all on function app_private.add_payment(uuid, jsonb) from public;

/** Submits the registration form. Returns the record and a session token. */
create or replace function public.public_submit_registration(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e public.events;
  s public.registration_settings;
  t public.registration_types;
  v_batch uuid;
  v_year integer := (p->>'batch')::integer;
  v_guests jsonb := coalesce(p->'guests', '[]'::jsonb);
  v_count integer;
  v_no integer;
  v_id uuid;
  v_email text := lower(trim(p->>'email'));
  g jsonb;
begin
  select * into e from public.events where id = (p->>'eventId')::uuid and status <> 'draft' for update;
  if e.id is null then perform app_private.fail(404, 'That event isn''t open for registration.'); end if;
  select * into s from public.registration_settings where event_id = e.id;
  if s.event_id is not null and (s.status <> 'open' or (s.closes_on is not null and current_date > s.closes_on)
                                 or (s.opens_on is not null and current_date < s.opens_on)) then
    perform app_private.fail(400, 'Registration is closed.');
  end if;
  if s.capacity is not null and (select count(*) from public.registrants where event_id = e.id and registration_status <> 'cancelled') >= s.capacity then
    perform app_private.fail(400, 'Registration is full.');
  end if;

  select * into t from public.registration_types where event_id = e.id and (code = p->>'type' or id::text = p->>'type');
  if t.id is null or not t.is_available then perform app_private.fail(400, 'That registration type isn''t available.'); end if;
  v_count := jsonb_array_length(v_guests);
  if v_count > t.max_guests then
    perform app_private.fail(400, t.name || ' allows up to ' || t.max_guests || ' guests.');
  end if;
  if not (coalesce((p->'consents'->>'privacy')::boolean, false) and coalesce((p->'consents'->>'terms')::boolean, false)
          and coalesce((p->'consents'->>'data')::boolean, false)) then
    perform app_private.fail(400, 'Agree to all three to submit.');
  end if;
  if coalesce(trim(p->>'firstName'), '') = '' or coalesce(trim(p->>'lastName'), '') = '' then
    perform app_private.fail(400, 'Enter your first and last name.');
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then perform app_private.fail(400, 'Enter a valid email address.'); end if;
  if v_year is null or v_year < 1900 or v_year > extract(year from e.event_date) then
    perform app_private.fail(400, 'Pick your batch year.');
  end if;

  insert into public.batches (year, label) values (v_year, 'Batch ' || v_year) on conflict (year) do nothing;
  select id into v_batch from public.batches where year = v_year;

  select coalesce(max(substring(registration_no from '(\d+)$')::integer), 0) + 1 into v_no
    from public.registrants where event_id = e.id;

  insert into public.registrants (
    event_id, registration_no, qr_token, batch_id, registration_type_id, first_name, middle_name, last_name, suffix,
    nickname, email, mobile, city, country, department, program_course, student_no, section, show_name_on_batch,
    shirt_size, meal, accessibility_needs, special_instructions, total_amount, consent_privacy, consent_terms,
    consent_data, consented_at)
  values (
    e.id, 'SPCT-AH-' || to_char(e.event_date, 'YYYY') || '-' || lpad(v_no::text, 6, '0'),
    replace(gen_random_uuid()::text, '-', ''), v_batch, t.id,
    trim(p->>'firstName'), nullif(trim(p->>'middleName'), ''), trim(p->>'lastName'), nullif(nullif(trim(p->>'suffix'), ''), '—'),
    nullif(trim(p->>'nickname'), ''), v_email,
    nullif(trim(concat_ws(' ', nullif(trim(p->>'countryCode'), ''), nullif(trim(p->>'mobile'), ''))), ''),
    nullif(trim(p->>'city'), ''), nullif(trim(p->>'country'), ''), app_private.db_department(p->>'department'),
    nullif(trim(p->>'program'), ''), nullif(trim(p->>'studentNo'), ''), nullif(trim(p->>'section'), ''),
    coalesce((p->>'showOnBatch')::boolean, false), nullif(trim(p->>'shirtSize'), ''),
    case app_private.db_choice(p->>'meal') when 'regular' then 'regular' when 'vegetarian' then 'vegetarian' when 'no_pork' then 'no_pork' end,
    nullif(trim(p->>'accessibility'), ''), nullif(trim(p->>'instructions'), ''),
    t.base_fee + v_count * t.guest_fee, true, true, true, now())
  returning id into v_id;

  for g in select * from jsonb_array_elements(v_guests) loop
    if coalesce(trim(g->>'name'), '') = '' then perform app_private.fail(400, 'Enter each guest''s name.'); end if;
    insert into public.guests (registrant_id, full_name, relationship, meal, mobile)
    values (v_id, trim(g->>'name'),
            case when app_private.db_choice(g->>'relationship') in ('spouse_partner', 'child', 'sibling', 'parent', 'friend')
                 then app_private.db_choice(g->>'relationship') else 'other' end,
            case app_private.db_choice(g->>'meal') when 'vegetarian' then 'vegetarian' when 'no_pork' then 'no_pork' else 'regular' end,
            nullif(trim(g->>'mobile'), ''));
  end loop;

  if p ? 'payment' and jsonb_typeof(p->'payment') = 'object' then
    perform app_private.add_payment(v_id, p->'payment');
  end if;

  return jsonb_build_object('registration', app_private.mine(v_id), 'accessToken', app_private.new_token(v_id));
end $$;

/** The signed-in registrant's record. */
create or replace function public.public_my_registration(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  return app_private.mine(app_private.token_registrant(p_token));
end $$;

/** A payment sent from My Registration. */
create or replace function public.public_report_payment(p_token text, p_payment jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := app_private.token_registrant(p_token);
begin
  if (select payment_status from public.registrants where id = v_id) in ('verified', 'waived') then
    perform app_private.fail(400, 'Your payment is already verified.');
  end if;
  perform app_private.add_payment(v_id, p_payment);
  return app_private.mine(v_id);
end $$;

/** Where to send the pass link again. Only the session holder gets the address. */
create or replace function public.public_pass_email(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_email text;
begin
  select email into v_email from public.registrants where id = app_private.token_registrant(p_token);
  return jsonb_build_object('email', v_email, 'maskedEmail', app_private.mask_email(v_email));
end $$;

/** Cancels the registration and ends every session for it. */
create or replace function public.public_cancel_registration(p_token text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_id uuid := app_private.token_registrant(p_token);
begin
  if exists (select 1 from public.check_ins where registrant_id = v_id) then
    perform app_private.fail(400, 'You''ve already checked in, so this can''t be cancelled online.');
  end if;
  update public.registrants set registration_status = 'cancelled' where id = v_id;
  update public.registrant_access_tokens set revoked_at = now() where registrant_id = v_id and revoked_at is null;
  return jsonb_build_object('cancelled', true);
end $$;

/**
 * After the emailed sign-in link (Supabase email login), swaps that login for a
 * My Registration session. The address comes from the verified login, never
 * from the caller.
 */
drop function if exists public.public_session_from_login(uuid);
create or replace function public.public_session_from_login() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(auth.jwt()->>'email');
  v_id uuid;
begin
  if auth.uid() is null or v_email is null then perform app_private.fail(401, 'Your sign-in link has expired. Ask for a new one.'); end if;
  select id into v_id from public.registrants
   where event_id = (app_private.public_event()).id and lower(email) = v_email and registration_status <> 'cancelled'
   order by created_at desc limit 1;
  if v_id is null then
    perform app_private.fail(404, 'We couldn''t find a registration for ' || app_private.mask_email(v_email) || '.');
  end if;
  return jsonb_build_object('accessToken', app_private.new_token(v_id));
end $$;

-- =====================================================================
-- STAFF APP FUNCTIONS (signed-in staff, checked against Roles)
-- =====================================================================

/**
 * Who is signed in. The first sign-in links the Supabase login to the
 * staff_users row with the same email and turns an invite into active.
 */
create or replace function public.staff_profile() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(auth.jwt()->>'email');
  v_staff public.staff_users;
begin
  if auth.uid() is null then perform app_private.fail(401, 'Sign in to continue.'); end if;
  select * into v_staff from public.staff_users where auth_user_id = auth.uid();
  if v_staff.id is null then
    update public.staff_users set auth_user_id = auth.uid(), status = case when status = 'invited' then 'active' else status end
     where lower(email) = v_email and auth_user_id is null
    returning * into v_staff;
  end if;
  if v_staff.id is null then
    perform app_private.fail(403, 'This email isn''t on the event team. Ask an Event Administrator to add you.');
  end if;
  if v_staff.status <> 'active' then perform app_private.fail(403, 'Your access has been turned off.'); end if;
  update public.staff_users set last_active_at = now() where id = v_staff.id;

  return jsonb_build_object(
    'id', v_staff.id, 'fullName', v_staff.full_name, 'email', v_staff.email,
    'role', (select name from public.roles where id = v_staff.role_id),
    'permissions', coalesce((select jsonb_object_agg(module, access) from public.role_permissions where role_id = v_staff.role_id), '{}'::jsonb));
end $$;

/** Events for the header's event selector. */
create or replace function public.admin_list_events() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform app_private.current_staff();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'name', e.name, 'theme', coalesce(e.theme, ''),
      'startsAt', app_private.starts_at(e.event_date, e.start_time), 'venue', coalesce(e.venue_name, ''),
      'status', case e.status when 'current' then 'live' when 'archived' then 'closed' else 'upcoming' end,
      'gatesOpen', e.gates_open,
      'capacity', coalesce((select capacity from public.registration_settings s where s.event_id = e.id), 0))
    order by (e.status = 'current') desc, e.event_date desc) from public.events e), '[]'::jsonb);
end $$;

/** The dashboard's four headline cards. */
create or replace function public.admin_dashboard_summary(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_total integer; v_confirmed integer; v_week integer;
  v_last_hour jsonb;
begin
  perform app_private.require('dashboard', 'view');
  select count(*), count(*) filter (where payment_status in ('verified', 'waived')),
         count(*) filter (where created_at > now() - interval '7 days')
    into v_total, v_confirmed, v_week
    from public.registrants where event_id = p_event_id and registration_status <> 'cancelled';

  -- Check-ins per minute in 4-minute buckets over the last hour, oldest first.
  select jsonb_agg(round(coalesce(n, 0) / 4.0)::int order by b) into v_last_hour
  from generate_series(0, 14) b
  left join lateral (
    select count(*) n from public.check_ins c
    where c.event_id = p_event_id and c.guest_id is null
      and c.checked_in_at >= now() - make_interval(mins => 60 - b * 4)
      and c.checked_in_at <  now() - make_interval(mins => 56 - b * 4)) x on true;

  return jsonb_build_object(
    'registrations', jsonb_build_object(
      'total', v_total, 'thisWeek', v_week,
      'capacity', coalesce((select capacity from public.registration_settings where event_id = p_event_id), 0)),
    'payments', jsonb_build_object('confirmed', v_confirmed, 'pending', v_total - v_confirmed),
    'revenue', (select jsonb_build_object(
        'collected', coalesce(sum(amount_paid) filter (where status = 'verified'), 0),
        'today', coalesce(sum(amount_paid) filter (where status = 'verified' and reviewed_at > now() - interval '1 day'), 0),
        'awaitingAmount', coalesce(sum(amount_paid) filter (where status = 'pending_verification'), 0),
        'awaitingProofs', count(*) filter (where status = 'pending_verification'))
      from public.payments where event_id = p_event_id),
    'checkIn', jsonb_build_object(
      'perMinute', coalesce((v_last_hour->>14)::int, 0),
      'lastHour', v_last_hour,
      'total', (select count(*) from public.check_ins where event_id = p_event_id and guest_id is null),
      'byGate', coalesce((select jsonb_agg(jsonb_build_object('gate', gate, 'count', n) order by n desc)
          from (select coalesce(g.name, 'Desk') gate, count(*) n from public.check_ins c
                left join public.checkin_gates g on g.id = c.gate_id
                where c.event_id = p_event_id and c.guest_id is null group by 1) x), '[]'::jsonb)),
    'syncedAt', app_private.iso(now()));
end $$;

/** The registrants table: search, batch and status filters, a page at a time. */
create or replace function public.admin_list_registrants(
  p_event_id uuid, p_status text default null, p_search text default null,
  p_batches integer[] default null, p_page integer default 1, p_page_size integer default 20)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_search text := nullif(lower(trim(p_search)), '');
  v_page integer := greatest(coalesce(p_page, 1), 1);
  v_size integer := least(greatest(coalesce(p_page_size, 20), 1), 200);
  v_result jsonb;
begin
  perform app_private.require('registrants', 'view');
  with base as (
    select r.id, app_private.list_item(r.id) item
    from public.registrants r join public.batches b on b.id = r.batch_id
    where r.event_id = p_event_id and r.registration_status <> 'cancelled'
      and (p_batches is null or cardinality(p_batches) = 0 or b.year = any (p_batches))
      and (v_search is null or lower(app_private.full_name(r)) like '%' || v_search || '%'
           or lower(r.registration_no) like '%' || v_search || '%' or lower(r.email) = v_search)
  ), rows as (
    select item from base where p_status is null or item->>'status' = p_status
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(item order by item->>'updatedAt' desc) from (
        select item from rows order by item->>'updatedAt' desc offset (v_page - 1) * v_size limit v_size) pg), '[]'::jsonb),
    'total', (select count(*) from rows),
    'page', v_page, 'pageSize', v_size,
    'counts', jsonb_build_object(
      'all', (select count(*) from base),
      'pending_verification', (select count(*) from base where item->>'status' = 'pending_verification'),
      'verified', (select count(*) from base where item->>'status' = 'verified'),
      'checked_in', (select count(*) from base where item->>'status' = 'checked_in'),
      'rejected', (select count(*) from base where item->>'status' = 'rejected')))
  into v_result;
  return v_result;
end $$;

/** Registrants per batch, for the batch filter. */
create or replace function public.admin_batch_counts(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform app_private.require('registrants', 'view');
  return coalesce((select jsonb_agg(jsonb_build_object('batch', year, 'registrants', n) order by year desc)
    from (select b.year, count(*) n from public.registrants r join public.batches b on b.id = r.batch_id
          where r.event_id = p_event_id and r.registration_status <> 'cancelled' group by b.year) x), '[]'::jsonb);
end $$;

/** Payment reports waiting for review, oldest first, with the checks staff read. */
create or replace function public.admin_payment_queue(p_event_id uuid, p_method text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_code text := app_private.db_method(p_method);
begin
  perform app_private.require('payments', 'view');
  return (with q as (
    select p.*, r.id rid, r.registration_no, app_private.full_name(r) full_name, r.first_name, r.last_name,
           b.year batch, t.name type_name, m.code method_code, m.account_number, m.name method_name,
           (select string_agg(o.registration_no, ', ') from public.payments op join public.registrants o on o.id = op.registrant_id
             where op.id <> p.id and op.reference_no = p.reference_no and op.status <> 'rejected') dup_ref,
           s.opens_on, s.closes_on
    from public.payments p
    join public.registrants r on r.id = p.registrant_id
    join public.batches b on b.id = r.batch_id
    join public.registration_types t on t.id = r.registration_type_id
    join public.payment_methods m on m.id = p.payment_method_id
    left join public.registration_settings s on s.event_id = p.event_id
    where p.event_id = p_event_id and p.status = 'pending_verification' and r.registration_status <> 'cancelled'
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', q.id, 'registrantId', q.rid, 'referenceNo', q.registration_no, 'fullName', q.full_name,
        'batch', q.batch, 'type', q.type_name, 'method', app_private.fe_method(q.method_code),
        'amountPaid', q.amount_paid, 'amountExpected', q.amount_expected, 'reference', coalesce(q.reference_no, '—'),
        'paidOn', coalesce(to_char(q.paid_on, 'YYYY-MM-DD'), to_char(q.submitted_at, 'YYYY-MM-DD')),
        'account', coalesce(q.account_number, '—'),
        'fileName', coalesce(regexp_replace(q.proof_path, '^.*/', ''), 'No receipt'),
        'proofPath', q.proof_path,
        'uploadedAt', app_private.iso(q.submitted_at),
        'checks', jsonb_build_array(
          jsonb_build_object('field', 'Amount', 'onReceipt', app_private.peso(q.amount_paid),
            'ourRecord', case when q.amount_paid < q.amount_expected then app_private.peso(q.amount_expected) || ' expected' else 'Matches' end,
            'ok', q.amount_paid >= q.amount_expected),
          jsonb_build_object('field', 'Reference', 'onReceipt', coalesce(q.reference_no, '—'),
            'ourRecord', case when q.dup_ref is null then 'Unique in system' else 'Also sent by ' || q.dup_ref end,
            'ok', q.dup_ref is null),
          jsonb_build_object('field', 'Name', 'onReceipt', q.first_name || ' ' || left(q.last_name, 1) || '.',
            'ourRecord', q.full_name, 'ok', true),
          jsonb_build_object('field', 'Paid on', 'onReceipt', coalesce(app_private.short_date(q.paid_on), '—'),
            'ourRecord', case when q.paid_on is null then 'No date given'
                              when (q.opens_on is null or q.paid_on >= q.opens_on) and q.paid_on <= current_date then 'Within window'
                              else 'Outside the registration window' end,
            'ok', q.paid_on is not null and (q.opens_on is null or q.paid_on >= q.opens_on) and q.paid_on <= current_date),
          jsonb_build_object('field', 'Account', 'onReceipt', coalesce(q.account_number, '—'),
            'ourRecord', 'Official alumni ' || q.method_name, 'ok', true)),
        'warning', case when q.amount_paid < q.amount_expected then
            app_private.peso(q.amount_expected - q.amount_paid) || ' short. ' || q.type_name || ' is ' ||
            app_private.peso(q.amount_expected) || '. Approve only if the balance is paid at the desk.' end)
      order by q.submitted_at) from q where v_code is null or q.method_code = v_code), '[]'::jsonb),
    'counts', (select jsonb_build_object('all', count(*)) ||
                      coalesce(jsonb_object_agg(app_private.fe_method(method_code), n) filter (where method_code is not null), '{}'::jsonb)
               from (select method_code, count(*) n from q group by method_code) c)));
end $$;

/** Approves or rejects a payment report. Returns the registrant's updated row. */
create or replace function public.admin_review_payment(p_payment_id uuid, p_decision text, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('payments', 'edit');
  p public.payments;
  v_note text := nullif(trim(p_note), '');
begin
  if p_decision not in ('approve', 'reject') then perform app_private.fail(400, 'Choose approve or reject.'); end if;
  if p_decision = 'reject' and v_note is null then
    perform app_private.fail(400, 'Add a note so the registrant knows what to fix.');
  end if;
  select * into p from public.payments where id = p_payment_id for update;
  if p.id is null or p.status <> 'pending_verification' then
    perform app_private.fail(409, 'That payment was already reviewed by someone else.');
  end if;

  update public.payments set
    status = case p_decision when 'approve' then 'verified' else 'rejected' end,
    reviewed_by = v_staff.id, reviewed_at = now(),
    rejection_reason = case when p_decision = 'reject' then v_note end
  where id = p.id;

  insert into public.audit_logs (event_id, staff_user_id, action, record_type, record_id, record_label, details)
  select p.event_id, v_staff.id, case p_decision when 'approve' then 'verified_payment' else 'rejected_payment' end,
         'payments', p.id, app_private.full_name(r) || ' · ' || app_private.peso(p.amount_paid), v_note
  from public.registrants r where r.id = p.registrant_id;

  return app_private.list_item(p.registrant_id);
end $$;

/** The bell: latest notifications, with this staff member's read state. */
create or replace function public.admin_notifications() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.current_staff();
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', n.id, 'title', n.title, 'body', coalesce(n.body, ''), 'createdAt', app_private.iso(n.created_at),
      'read', v_staff.notifications_read_at is not null and n.created_at <= v_staff.notifications_read_at)
    order by n.created_at desc)
    from (select * from public.notifications order by created_at desc limit 30) n), '[]'::jsonb);
end $$;

create or replace function public.admin_mark_notifications_read() returns void
language plpgsql security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.current_staff();
begin
  update public.staff_users set notifications_read_at = now() where id = v_staff.id;
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.public_site()', 'public.public_check_duplicate(uuid, text)', 'public.public_submit_registration(jsonb)',
    'public.public_my_registration(text)', 'public.public_report_payment(text, jsonb)', 'public.public_pass_email(text)',
    'public.public_cancel_registration(text)', 'public.public_session_from_login()'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
  foreach f in array array[
    'public.staff_profile()', 'public.admin_list_events()', 'public.admin_dashboard_summary(uuid)',
    'public.admin_list_registrants(uuid, text, text, integer[], integer, integer)', 'public.admin_batch_counts(uuid)',
    'public.admin_payment_queue(uuid, text)', 'public.admin_review_payment(uuid, text, text)',
    'public.admin_notifications()', 'public.admin_mark_notifications_read()'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. STORAGE (Supabase only; skipped where there is no storage schema)
-- payment-proofs is private: anyone may upload a receipt into incoming/,
-- only payments staff may open one. The other buckets are public images.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then return; end if;

  insert into storage.buckets (id, name, public) values
    ('payment-proofs', 'payment-proofs', false),
    ('announcements', 'announcements', true),
    ('sponsors', 'sponsors', true),
    ('gallery', 'gallery', true),
    ('raffle', 'raffle', true),
    ('branding', 'branding', true)
  on conflict (id) do nothing;

  execute 'drop policy if exists "payment proofs: anyone uploads" on storage.objects';
  execute $p$create policy "payment proofs: anyone uploads" on storage.objects for insert to anon, authenticated
    with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = 'incoming')$p$;
  execute 'drop policy if exists "payment proofs: payments staff read" on storage.objects';
  execute $p$create policy "payment proofs: payments staff read" on storage.objects for select to authenticated
    using (bucket_id = 'payment-proofs' and public.has_permission('payments', 'view'))$p$;
  execute 'drop policy if exists "public images: content staff manage" on storage.objects';
  execute $p$create policy "public images: content staff manage" on storage.objects for all to authenticated
    using (bucket_id in ('announcements', 'sponsors', 'gallery', 'raffle', 'branding') and public.has_permission('content', 'edit'))
    with check (bucket_id in ('announcements', 'sponsors', 'gallery', 'raffle', 'branding') and public.has_permission('content', 'edit'))$p$;
end $$;

commit;
