-- =====================================================================
-- 11 · STAFF SYSTEM SETTINGS
-- What the staff app's System Settings screens call: Event, Registration,
-- Team, Roles, Audit log and Events. Run once in Supabase → SQL Editor,
-- after 08_admin_cms.sql. Safe to run again.
--
-- Every function checks the Roles matrix's "system" module: view to read,
-- edit to change. Every change is written to the audit log (team and role
-- changes belong to no event, so they show in every event's log).
--
-- Nobody can be locked out: you can't disable or remove yourself or change
-- your own role, the last role that can edit System Settings can't be
-- deleted, and any change that would leave no active member with that
-- access is refused.
--
-- Inviting only adds the staff_users row (status invited). The person signs
-- in with Supabase email login; staff_profile() (05) links the login by
-- email and makes the invite active.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- STORAGE: System Settings editors upload the seal to the branding bucket
-- (05 lets content editors manage it too).
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then return; end if;
  execute 'drop policy if exists "branding: system staff manage" on storage.objects';
  execute $p$create policy "branding: system staff manage" on storage.objects for all to authenticated
    using (bucket_id = 'branding' and public.has_permission('system', 'edit'))
    with check (bucket_id = 'branding' and public.has_permission('system', 'edit'))$p$;
end $$;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

/** The Roles matrix's columns, in the screen's order. */
create or replace function app_private.permission_modules() returns text[]
language sql immutable as $$
  select array['dashboard', 'registrants', 'payments', 'checkin', 'raffle', 'content', 'reports', 'exports', 'system']
$$;

/** A "2027-12-11" field, or a 400 that says what to send. */
create or replace function app_private.settings_date(p jsonb, p_key text) returns date
language plpgsql stable as $$
begin
  return nullif(trim(p ->> p_key), '')::date;
exception when others then
  perform app_private.fail(400, 'Use a date like 2027-12-11.');
end $$;

/** A "15:00" field, or a 400. */
create or replace function app_private.settings_time(p jsonb, p_key text) returns time
language plpgsql stable as $$
begin
  return nullif(trim(p ->> p_key), '')::time;
exception when others then
  perform app_private.fail(400, 'Use a time like 15:00.');
end $$;

/** The app's event status: current = live, archived = closed, draft = upcoming. */
create or replace function app_private.fe_event_status(p_status text) returns text
language sql immutable as $$
  select case p_status when 'current' then 'live' when 'archived' then 'closed' else 'upcoming' end
$$;

create or replace function app_private.settings_event(e public.events) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'eventId', e.id, 'name', e.name, 'title', e.title, 'theme', coalesce(e.theme, ''), 'slogan', coalesce(e.slogan, ''),
    'date', to_char(e.event_date, 'YYYY-MM-DD'), 'startTime', to_char(e.start_time, 'HH24:MI'),
    'venue', coalesce(e.venue_name, ''), 'address', coalesce(e.venue_address, ''), 'mapUrl', e.map_url,
    'contactEmail', coalesce(e.contact_email, ''), 'officeHours', coalesce(e.office_hours, ''),
    'officePhone', e.office_phone, 'logo', app_private.cms_image(e.logo_url),
    'copyrightLine', coalesce(e.copyright_line, ''), 'gatesOpen', e.gates_open)
$$;

create or replace function app_private.settings_type(t public.registration_types) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', t.id, 'name', t.name, 'description', t.description, 'fee', t.base_fee,
    'maxGuests', t.max_guests, 'guestFee', t.guest_fee, 'isAvailable', t.is_available)
$$;

/** The line under a type's name when staff leave it empty. */
create or replace function app_private.describe_type(p_max_guests integer, p_guest_fee numeric, p_available boolean)
returns text language sql immutable as $$
  select case when not p_available then 'Not available for this event'
              when p_max_guests = 0 then 'Just you'
              else 'Up to ' || p_max_guests || ' guests · ' || app_private.peso(p_guest_fee) || ' each' end
$$;

create or replace function app_private.settings_method(m public.payment_methods) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', m.id, 'method', app_private.fe_method(m.code), 'name', m.name,
    'accountName', coalesce(m.account_name, ''), 'accountNo', coalesce(m.account_number, ''),
    'hint', m.hint, 'isActive', m.is_active)
$$;

create or replace function app_private.settings_staff(s public.staff_users, p_me uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', s.id, 'fullName', s.full_name, 'email', s.email, 'roleId', s.role_id,
    'roleName', (select name from public.roles where id = s.role_id), 'status', s.status,
    'lastActiveAt', app_private.iso(s.last_active_at), 'isYou', s.id = p_me)
$$;

create or replace function app_private.settings_role(r public.roles) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', r.id, 'name', r.name, 'description', r.description,
    'permissions', (select jsonb_object_agg(m, coalesce(rp.access, 'none'))
                    from unnest(app_private.permission_modules()) m
                    left join public.role_permissions rp on rp.role_id = r.id and rp.module = m),
    'members', (select count(*) from public.staff_users s where s.role_id = r.id))
$$;

create or replace function app_private.settings_admin_event(e public.events) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', e.id, 'name', e.name, 'theme', coalesce(e.theme, ''),
    'startsAt', app_private.starts_at(e.event_date, e.start_time), 'venue', coalesce(e.venue_name, ''),
    'status', app_private.fe_event_status(e.status),
    'registrations', (select count(*) from public.registrants r
                      where r.event_id = e.id and r.registration_status <> 'cancelled'))
$$;

/** Someone active must still be able to change System Settings, or nobody could undo this. */
-- Volatile, so it sees the change the calling function just made.
create or replace function app_private.keep_an_administrator() returns void
language plpgsql as $$
begin
  if not exists (select 1 from public.staff_users s
                 join public.role_permissions rp on rp.role_id = s.role_id
                 where s.status = 'active' and rp.module = 'system' and rp.access = 'edit') then
    perform app_private.fail(409, 'Someone active must keep edit access to System Settings. Give another member that first.');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- EVENT
-- ---------------------------------------------------------------------

create or replace function public.admin_settings_event(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'view');
  e public.events;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  return app_private.settings_event(e);
end $$;

create or replace function public.admin_save_event_settings(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_name text := app_private.cms_text(p, 'name');
  v_date date := app_private.settings_date(p, 'date');
  e public.events;
begin
  if v_name is null then perform app_private.fail(400, 'Give the event a name.'); end if;
  if v_date is null then perform app_private.fail(400, 'Pick the event date.'); end if;

  update public.events set
    name = v_name, title = app_private.cms_text(p, 'title'), theme = app_private.cms_text(p, 'theme'),
    slogan = app_private.cms_text(p, 'slogan'), event_date = v_date,
    start_time = app_private.settings_time(p, 'startTime'),
    venue_name = app_private.cms_text(p, 'venue'), venue_address = app_private.cms_text(p, 'address'),
    map_url = app_private.cms_text(p, 'mapUrl'), contact_email = lower(app_private.cms_text(p, 'contactEmail')),
    office_hours = app_private.cms_text(p, 'officeHours'), office_phone = app_private.cms_text(p, 'officePhone'),
    logo_url = app_private.cms_text(p, 'logoPath'), copyright_line = app_private.cms_text(p, 'copyrightLine'),
    gates_open = coalesce((p ->> 'gatesOpen')::boolean, gates_open), updated_at = now()
  where id = (p ->> 'eventId')::uuid
  returning * into e;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;

  -- The CMS homepage shows the same theme and slogan; keep its copy in step.
  update public.homepage_settings set theme_title = coalesce(e.theme, theme_title), slogan = e.slogan, updated_at = now()
  where event_id = e.id;

  perform app_private.audit(e.id, v_staff, 'updated', 'events', e.id, 'Event settings', e.name);
  return app_private.settings_event(e);
end $$;

-- ---------------------------------------------------------------------
-- REGISTRATION
-- ---------------------------------------------------------------------

create or replace function public.admin_settings_registration(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'view');
  e public.events;
  s public.registration_settings;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  select * into s from public.registration_settings where event_id = p_event_id;

  return jsonb_build_object(
    'eventId', e.id,
    'opensOn', to_char(s.opens_on, 'YYYY-MM-DD'),
    'closesOn', to_char(s.closes_on, 'YYYY-MM-DD'),
    'paymentDeadline', to_char(e.payment_deadline, 'YYYY-MM-DD'),
    'capacity', s.capacity,
    'status', coalesce(s.status, case when e.registration_open then 'open' else 'closed' end),
    'flagDuplicates', coalesce(s.flag_duplicates, true),
    'allowPayLater', coalesce(s.allow_pay_later, true),
    'requireProof', coalesce(s.require_proof, true),
    'types', coalesce((select jsonb_agg(app_private.settings_type(t) order by t.sort_order, t.name)
                       from public.registration_types t where t.event_id = e.id), '[]'::jsonb),
    -- "other" has no place on the public site (public_site leaves it out), so it isn't offered here.
    'methods', coalesce((select jsonb_agg(app_private.settings_method(m) order by m.sort_order, m.name)
                         from public.payment_methods m where m.event_id = e.id and m.code <> 'other'), '[]'::jsonb));
end $$;

create or replace function public.admin_save_registration_settings(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_event uuid := (p ->> 'eventId')::uuid;
  v_opens date := app_private.settings_date(p, 'opensOn');
  v_closes date := app_private.settings_date(p, 'closesOn');
  v_capacity integer := nullif(p ->> 'capacity', '')::integer;
  v_status text := coalesce(p ->> 'status', 'closed');
begin
  if not exists (select 1 from public.events where id = v_event) then
    perform app_private.fail(404, 'That event no longer exists.');
  end if;
  if v_status not in ('open', 'paused', 'closed') then perform app_private.fail(400, 'Choose open, paused or closed.'); end if;
  if v_opens is not null and v_closes is not null and v_closes < v_opens then
    perform app_private.fail(400, 'Registration can’t close before it opens.');
  end if;
  if v_capacity is not null and v_capacity < 1 then perform app_private.fail(400, 'Capacity must be at least 1.'); end if;

  insert into public.registration_settings (event_id, opens_on, closes_on, capacity, status, flag_duplicates, allow_pay_later, require_proof)
  values (v_event, v_opens, v_closes, v_capacity, v_status,
          coalesce((p ->> 'flagDuplicates')::boolean, true), coalesce((p ->> 'allowPayLater')::boolean, true),
          coalesce((p ->> 'requireProof')::boolean, true))
  on conflict (event_id) do update set
    opens_on = excluded.opens_on, closes_on = excluded.closes_on, capacity = excluded.capacity, status = excluded.status,
    flag_duplicates = excluded.flag_duplicates, allow_pay_later = excluded.allow_pay_later,
    require_proof = excluded.require_proof, updated_at = now();

  update public.events set registration_open = (v_status = 'open'),
    payment_deadline = app_private.settings_date(p, 'paymentDeadline'), updated_at = now()
  where id = v_event;

  perform app_private.audit(v_event, v_staff, 'updated', 'registration_settings', v_event, 'Registration window',
                            'Status ' || v_status);
end $$;

create or replace function public.admin_save_registration_type(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_event uuid := (p ->> 'eventId')::uuid;
  v_name text := app_private.cms_text(p, 'name');
  v_fee numeric := coalesce((p ->> 'fee')::numeric, 0);
  v_max integer := coalesce((p ->> 'maxGuests')::integer, 0);
  v_guest_fee numeric := case when coalesce((p ->> 'maxGuests')::integer, 0) > 0 then coalesce((p ->> 'guestFee')::numeric, 0) else 0 end;
  v_available boolean := coalesce((p ->> 'isAvailable')::boolean, true);
  t public.registration_types;
begin
  if not exists (select 1 from public.events where id = v_event) then
    perform app_private.fail(404, 'That event no longer exists.');
  end if;
  if v_name is null then perform app_private.fail(400, 'Name the registration type.'); end if;
  if v_fee < 0 or v_guest_fee < 0 or v_max < 0 then perform app_private.fail(400, 'Fees and guests can’t be negative.'); end if;
  if exists (select 1 from public.registration_types where event_id = v_event and lower(name) = lower(v_name)
             and id is distinct from v_id) then
    perform app_private.fail(409, 'There’s already a registration type with that name.');
  end if;

  if v_id is null then
    insert into public.registration_types (event_id, name, description, base_fee, max_guests, guest_fee, is_available, sort_order)
    values (v_event, v_name,
            coalesce(app_private.cms_text(p, 'description'), app_private.describe_type(v_max, v_guest_fee, v_available)),
            v_fee, v_max, v_guest_fee, v_available,
            coalesce((select max(sort_order) + 1 from public.registration_types where event_id = v_event), 1))
    returning * into t;
  else
    update public.registration_types set
      name = v_name,
      description = coalesce(app_private.cms_text(p, 'description'), app_private.describe_type(v_max, v_guest_fee, v_available)),
      base_fee = v_fee, max_guests = v_max, guest_fee = v_guest_fee, is_available = v_available
    where id = v_id and event_id = v_event
    returning * into t;
    if t.id is null then perform app_private.fail(404, 'That registration type no longer exists.'); end if;
  end if;

  perform app_private.audit(v_event, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'registration_types', t.id, t.name, app_private.peso(t.base_fee));
  return app_private.settings_type(t);
end $$;

create or replace function public.admin_delete_registration_type(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  t public.registration_types;
begin
  if exists (select 1 from public.registrants where registration_type_id = p_id) then
    perform app_private.fail(409, 'Registrants already chose this type. Turn it off instead.');
  end if;
  delete from public.registration_types where id = p_id returning * into t;
  if t.id is null then perform app_private.fail(404, 'That registration type no longer exists.'); end if;
  perform app_private.audit(t.event_id, v_staff, 'deleted', 'registration_types', t.id, t.name);
end $$;

create or replace function public.admin_save_payment_method(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_event uuid := (p ->> 'eventId')::uuid;
  v_code text := app_private.db_method(p ->> 'method');
  v_name text := app_private.cms_text(p, 'name');
  v_number text := app_private.cms_text(p, 'accountNo');
  m public.payment_methods;
begin
  if not exists (select 1 from public.events where id = v_event) then
    perform app_private.fail(404, 'That event no longer exists.');
  end if;
  if v_code is null then perform app_private.fail(400, 'Pick a payment method.'); end if;
  if v_name is null then perform app_private.fail(400, 'Name the payment method.'); end if;
  if exists (select 1 from public.payment_methods where event_id = v_event and code = v_code and id is distinct from v_id) then
    perform app_private.fail(409, 'There’s already a ' || app_private.fe_method(v_code) || ' payment method.');
  end if;

  if v_id is null then
    insert into public.payment_methods (event_id, name, code, account_name, account_number, hint, image_label,
                                        requires_proof, is_active, sort_order)
    values (v_event, v_name, v_code, app_private.cms_text(p, 'accountName'), v_number, app_private.cms_text(p, 'hint'),
            upper(v_name), v_code <> 'cash', coalesce((p ->> 'isActive')::boolean, true),
            coalesce((select max(sort_order) + 1 from public.payment_methods where event_id = v_event), 1))
    returning * into m;
  else
    update public.payment_methods set
      name = v_name, code = v_code, account_name = app_private.cms_text(p, 'accountName'), account_number = v_number,
      -- A changed number is what Copy should give; otherwise keep the wording set up for it.
      copy_value = case when account_number is distinct from v_number then null else copy_value end,
      hint = app_private.cms_text(p, 'hint'), requires_proof = v_code <> 'cash',
      is_active = coalesce((p ->> 'isActive')::boolean, is_active)
    where id = v_id and event_id = v_event
    returning * into m;
    if m.id is null then perform app_private.fail(404, 'That payment method no longer exists.'); end if;
  end if;

  perform app_private.audit(v_event, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'payment_methods', m.id, m.name, case when m.is_active then 'On' else 'Off' end);
  return app_private.settings_method(m);
end $$;

create or replace function public.admin_delete_payment_method(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  m public.payment_methods;
begin
  if exists (select 1 from public.payments where payment_method_id = p_id) then
    perform app_private.fail(409, 'Payments were made with this method. Turn it off instead.');
  end if;
  delete from public.payment_methods where id = p_id returning * into m;
  if m.id is null then perform app_private.fail(404, 'That payment method no longer exists.'); end if;
  perform app_private.audit(m.event_id, v_staff, 'deleted', 'payment_methods', m.id, m.name);
end $$;

-- ---------------------------------------------------------------------
-- TEAM
-- ---------------------------------------------------------------------

create or replace function public.admin_team() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('system', 'view');
begin
  return coalesce((select jsonb_agg(app_private.settings_staff(s, v_staff.id) order by s.created_at, s.full_name)
                   from public.staff_users s), '[]'::jsonb);
end $$;

/** Invites when there's no id (the row only; they sign in by email link), else renames or changes the role. */
create or replace function public.admin_save_staff(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_name text := app_private.cms_text(p, 'fullName');
  v_role public.roles;
  v_email text := lower(app_private.cms_text(p, 'email'));
  s public.staff_users;
begin
  if v_name is null then perform app_private.fail(400, 'Add their name.'); end if;
  select * into v_role from public.roles where id = nullif(p ->> 'roleId', '')::uuid;
  if v_role.id is null then perform app_private.fail(404, 'That role no longer exists.'); end if;

  if v_id is null then
    if v_email is null or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
      perform app_private.fail(400, 'Enter a valid email address.');
    end if;
    if exists (select 1 from public.staff_users where lower(email) = v_email) then
      perform app_private.fail(409, 'That email is already on the team.');
    end if;
    insert into public.staff_users (full_name, email, role_id, status)
    values (v_name, v_email, v_role.id, 'invited')
    returning * into s;
    perform app_private.audit(null, v_staff, 'invited', 'staff_users', s.id, s.full_name, v_role.name);
  else
    select * into s from public.staff_users where id = v_id;
    if s.id is null then perform app_private.fail(404, 'That team member no longer exists.'); end if;
    if s.id = v_staff.id and s.role_id <> v_role.id then
      perform app_private.fail(409, 'You can’t change your own role. Ask another administrator.');
    end if;
    update public.staff_users set full_name = v_name, role_id = v_role.id where id = v_id returning * into s;
    perform app_private.keep_an_administrator();
    perform app_private.audit(null, v_staff, 'updated', 'staff_users', s.id, s.full_name, v_role.name);
  end if;

  return app_private.settings_staff(s, v_staff.id);
end $$;

/** Turning access back on makes them active again, or invited if they never signed in. */
create or replace function public.admin_set_staff_status(p_id uuid, p_enabled boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  s public.staff_users;
begin
  if p_id = v_staff.id then perform app_private.fail(409, 'You can’t turn off your own access.'); end if;
  update public.staff_users set status = case when not p_enabled then 'disabled'
                                              when auth_user_id is null then 'invited' else 'active' end
  where id = p_id returning * into s;
  if s.id is null then perform app_private.fail(404, 'That team member no longer exists.'); end if;
  perform app_private.keep_an_administrator();
  perform app_private.audit(null, v_staff, case when p_enabled then 'enabled' else 'disabled' end,
                            'staff_users', s.id, s.full_name);
  return app_private.settings_staff(s, v_staff.id);
end $$;

/** Their past actions stay in the audit log, without their name. */
create or replace function public.admin_remove_staff(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  s public.staff_users;
begin
  if p_id = v_staff.id then perform app_private.fail(409, 'You can’t remove yourself from the team.'); end if;
  delete from public.staff_users where id = p_id returning * into s;
  if s.id is null then perform app_private.fail(404, 'That team member no longer exists.'); end if;
  perform app_private.keep_an_administrator();
  perform app_private.audit(null, v_staff, 'removed', 'staff_users', s.id, s.full_name);
end $$;

-- ---------------------------------------------------------------------
-- ROLES
-- ---------------------------------------------------------------------

create or replace function public.admin_roles() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('system', 'view');
begin
  return coalesce((select jsonb_agg(app_private.settings_role(r) order by r.created_at, r.name) from public.roles r),
                  '[]'::jsonb);
end $$;

create or replace function public.admin_save_role(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_name text := app_private.cms_text(p, 'name');
  v_permissions jsonb := coalesce(p -> 'permissions', '{}'::jsonb);
  r public.roles;
begin
  if v_name is null then perform app_private.fail(400, 'Name the role.'); end if;
  if exists (select 1 from public.roles where lower(name) = lower(v_name) and id is distinct from v_id) then
    perform app_private.fail(409, 'There’s already a role with that name.');
  end if;
  if exists (select 1 from jsonb_each_text(v_permissions) x
             where x.key <> all (app_private.permission_modules()) or x.value not in ('none', 'view', 'edit')) then
    perform app_private.fail(400, 'Each module takes none, view or edit.');
  end if;

  if v_id is null then
    insert into public.roles (name, description) values (v_name, app_private.cms_text(p, 'description')) returning * into r;
  else
    update public.roles set name = v_name, description = app_private.cms_text(p, 'description')
    where id = v_id returning * into r;
    if r.id is null then perform app_private.fail(404, 'That role no longer exists.'); end if;
  end if;

  insert into public.role_permissions (role_id, module, access)
  select r.id, m, coalesce(v_permissions ->> m, 'none') from unnest(app_private.permission_modules()) m
  on conflict (role_id, module) do update set access = excluded.access;

  perform app_private.keep_an_administrator();
  perform app_private.audit(null, v_staff, case when v_id is null then 'created' else 'updated' end, 'roles', r.id, r.name);
  return app_private.settings_role(r);
end $$;

create or replace function public.admin_delete_role(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  r public.roles;
begin
  if exists (select 1 from public.staff_users where role_id = p_id) then
    perform app_private.fail(409, 'Members still have this role. Give them another role first.');
  end if;
  if exists (select 1 from public.role_permissions where role_id = p_id and module = 'system' and access = 'edit')
     and not exists (select 1 from public.role_permissions where role_id <> p_id and module = 'system' and access = 'edit') then
    perform app_private.fail(409, 'This is the last role that can change System Settings.');
  end if;
  delete from public.roles where id = p_id returning * into r;
  if r.id is null then perform app_private.fail(404, 'That role no longer exists.'); end if;
  perform app_private.audit(null, v_staff, 'deleted', 'roles', r.id, r.name);
end $$;

-- ---------------------------------------------------------------------
-- AUDIT LOG
-- ---------------------------------------------------------------------

/**
 * One page of the event's log (plus the rows that belong to no event),
 * newest first, and every staff member, action and record type in it for
 * the filters. p: { eventId, page, pageSize, search?, staffId?, action?,
 * recordType?, from?, to? }.
 */
create or replace function public.admin_audit_log(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'view');
  v_event uuid := (p ->> 'eventId')::uuid;
  v_page integer := greatest(coalesce((p ->> 'page')::integer, 1), 1);
  v_size integer := least(greatest(coalesce((p ->> 'pageSize')::integer, 20), 1), 100);
  v_search text := lower(nullif(trim(p ->> 'search'), ''));
  v_staff_id uuid := nullif(p ->> 'staffId', '')::uuid;
  v_action text := nullif(p ->> 'action', '');
  v_type text := nullif(p ->> 'recordType', '');
  v_from timestamptz := nullif(p ->> 'from', '')::timestamptz;
  v_to timestamptz := nullif(p ->> 'to', '')::timestamptz;
begin
  return (
    with scoped as (
      select a.*, s.full_name from public.audit_logs a
      left join public.staff_users s on s.id = a.staff_user_id
      where a.event_id = v_event or a.event_id is null
    ), matched as (
      select * from scoped
      where (v_search is null or strpos(lower(concat_ws(' ', replace(action, '_', ' '), full_name, record_label, details)), v_search) > 0)
        and (v_staff_id is null or staff_user_id = v_staff_id)
        and (v_action is null or action = v_action)
        and (v_type is null or record_type = v_type)
        and (v_from is null or created_at >= v_from)
        and (v_to is null or created_at <= v_to)
    )
    select jsonb_build_object(
      'items', coalesce((select jsonb_agg(jsonb_build_object(
          'id', x.id, 'at', app_private.iso(x.created_at), 'staffName', x.full_name, 'action', x.action,
          'recordType', x.record_type, 'recordLabel', x.record_label, 'details', x.details) order by x.created_at desc)
        from (select * from matched order by created_at desc limit v_size offset (v_page - 1) * v_size) x), '[]'::jsonb),
      'total', (select count(*) from matched),
      'page', v_page,
      'pageSize', v_size,
      'staff', coalesce((select jsonb_agg(jsonb_build_object('id', x.staff_user_id, 'name', x.full_name) order by x.full_name)
        from (select distinct staff_user_id, full_name from scoped where staff_user_id is not null) x), '[]'::jsonb),
      'actions', coalesce((select jsonb_agg(distinct action order by action) from scoped), '[]'::jsonb),
      'recordTypes', coalesce((select jsonb_agg(distinct record_type order by record_type) from scoped
                               where record_type is not null), '[]'::jsonb))
  );
end $$;

-- ---------------------------------------------------------------------
-- EVENTS
-- ---------------------------------------------------------------------

create or replace function public.admin_events() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('system', 'view');
begin
  return coalesce((select jsonb_agg(app_private.settings_admin_event(e) order by (e.status = 'current') desc, e.event_date desc)
                   from public.events e), '[]'::jsonb);
end $$;

/**
 * A new homecoming, as a draft. It starts from the public event's contact
 * lines, branding, fees, payment methods and registration rules, with
 * registration closed and no dates.
 */
create or replace function public.admin_create_event(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  v_name text := app_private.cms_text(p, 'name');
  v_date date := app_private.settings_date(p, 'date');
  v_from public.events := app_private.public_event();
  e public.events;
begin
  if v_name is null then perform app_private.fail(400, 'Give the event a name.'); end if;
  if v_date is null then perform app_private.fail(400, 'Pick the event date.'); end if;

  insert into public.events (name, theme, event_date, venue_name, venue_address, contact_email, office_hours, office_phone,
                             logo_url, copyright_line, status, registration_open)
  values (v_name, app_private.cms_text(p, 'theme'), v_date, app_private.cms_text(p, 'venue'), v_from.venue_address,
          v_from.contact_email, v_from.office_hours, v_from.office_phone, v_from.logo_url, v_from.copyright_line,
          'draft', false)
  returning * into e;

  if v_from.id is not null then
    insert into public.registration_types (event_id, name, description, base_fee, max_guests, guest_fee, is_available, sort_order, code)
    select e.id, name, description, base_fee, max_guests, guest_fee, is_available, sort_order, code
    from public.registration_types where event_id = v_from.id;

    insert into public.payment_methods (event_id, name, code, account_name, account_number, instructions, requires_proof,
                                        is_active, sort_order, hint, copy_value, image_url, image_label)
    select e.id, name, code, account_name, account_number, instructions, requires_proof, is_active, sort_order, hint,
           copy_value, image_url, image_label
    from public.payment_methods where event_id = v_from.id;

    insert into public.registration_settings (event_id, capacity, status, flag_duplicates, allow_pay_later, require_proof)
    select e.id, capacity, 'closed', flag_duplicates, allow_pay_later, require_proof
    from public.registration_settings where event_id = v_from.id;
  end if;

  perform app_private.audit(e.id, v_staff, 'created', 'events', e.id, e.name);
  return app_private.settings_admin_event(e);
end $$;

/** One current event: the one it replaces is archived. */
create or replace function public.admin_set_current_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  e public.events;
begin
  update public.events set status = 'archived', gates_open = false, updated_at = now()
  where status = 'current' and id <> p_id;
  update public.events set status = 'current', updated_at = now() where id = p_id returning * into e;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  perform app_private.audit(e.id, v_staff, 'set_current', 'events', e.id, e.name);
end $$;

/** Archived: its records stay, registration closes and the gates shut. */
create or replace function public.admin_archive_event(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('system', 'edit');
  e public.events;
begin
  update public.events set status = 'archived', gates_open = false, registration_open = false, updated_at = now()
  where id = p_id returning * into e;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  update public.registration_settings set status = 'closed', updated_at = now() where event_id = p_id;
  perform app_private.audit(e.id, v_staff, 'archived', 'events', e.id, e.name);
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_settings_event(uuid)', 'public.admin_save_event_settings(jsonb)',
    'public.admin_settings_registration(uuid)', 'public.admin_save_registration_settings(jsonb)',
    'public.admin_save_registration_type(jsonb)', 'public.admin_delete_registration_type(uuid)',
    'public.admin_save_payment_method(jsonb)', 'public.admin_delete_payment_method(uuid)',
    'public.admin_team()', 'public.admin_save_staff(jsonb)', 'public.admin_set_staff_status(uuid, boolean)',
    'public.admin_remove_staff(uuid)',
    'public.admin_roles()', 'public.admin_save_role(jsonb)', 'public.admin_delete_role(uuid)',
    'public.admin_audit_log(jsonb)',
    'public.admin_events()', 'public.admin_create_event(jsonb)', 'public.admin_set_current_event(uuid)',
    'public.admin_archive_event(uuid)'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
