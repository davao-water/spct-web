-- =====================================================================
-- 10 · STAFF CHECK-IN STATION AND RAFFLE CONTROL
-- What the staff app's Check-In Station (Live monitor, Attendance) and
-- Raffle Control (Draw session, Prizes) screens call. Run once in
-- Supabase → SQL Editor, after 08_admin_cms.sql (it uses app_private.audit
-- from there). Safe to run again.
--
-- Check-in functions check the Roles matrix's "checkin" module, raffle
-- functions its "raffle" module: view to read, edit to change. Every change
-- is written to the audit log.
--
-- The raffle pick happens here, never in the browser: the app only asks for
-- a draw. The pool is everyone checked in whom the session's rules allow and
-- who hasn't been drawn in the session yet (a winner who was redrawn for not
-- being there stays out too). Being checked in and one prize per person
-- always apply; staff can change only the payment and guest rules.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

/** Someone at the check-in desk: their registration, payment, check-in and guests. */
create or replace function app_private.checkin_attendee(p_registrant_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'registrantId', r.id, 'referenceNo', r.registration_no, 'fullName', app_private.full_name(r), 'batch', b.year,
    'registration', r.registration_status, 'paymentVerified', r.payment_status in ('verified', 'waived'),
    'checkedInAt', app_private.iso(c.checked_in_at),
    'gate', case when c.id is not null then coalesce(g.name, 'Desk') end,
    'by', s.full_name,
    'guests', coalesce((select jsonb_agg(jsonb_build_object('id', gu.id, 'name', gu.full_name,
                                                            'checkedInAt', app_private.iso(gc.checked_in_at))
                                         order by gu.created_at, gu.full_name)
                        from public.guests gu
                        left join public.check_ins gc on gc.guest_id = gu.id
                        where gu.registrant_id = r.id), '[]'::jsonb))
  from public.registrants r
  join public.batches b on b.id = r.batch_id
  left join public.check_ins c on c.registrant_id = r.id and c.guest_id is null
  left join public.checkin_gates g on g.id = c.gate_id
  left join public.staff_users s on s.id = c.staff_user_id
  where r.id = p_registrant_id
$$;

/** The event's draw session, made with the default rules the first time it is needed. */
create or replace function app_private.raffle_session_of(p_event_id uuid) returns public.raffle_sessions
language plpgsql as $$
declare s public.raffle_sessions;
begin
  select * into s from public.raffle_sessions where event_id = p_event_id order by created_at limit 1;
  if s.id is null then
    if not exists (select 1 from public.events where id = p_event_id) then
      perform app_private.fail(404, 'That event no longer exists.');
    end if;
    insert into public.raffle_sessions (event_id, name) values (p_event_id, 'Grand raffle') returning * into s;
  end if;
  return s;
end $$;

/**
 * Who can win the next draw: checked in, allowed by the session's rules,
 * not cancelled, and not drawn in this session before.
 */
create or replace function app_private.raffle_pool(s public.raffle_sessions)
returns table (registrant_id uuid, guest_id uuid)
language sql stable as $$
  select r.id, null::uuid
  from public.registrants r
  where r.event_id = s.event_id and r.raffle_eligible and r.registration_status <> 'cancelled'
    and (not s.require_payment_verified or r.payment_status in ('verified', 'waived'))
    and exists (select 1 from public.check_ins c where c.registrant_id = r.id and c.guest_id is null)
    and not exists (select 1 from public.raffle_draws d
                    where d.session_id = s.id and d.winner_registrant_id = r.id and d.winner_guest_id is null)
  union all
  select r.id, g.id
  from public.guests g
  join public.registrants r on r.id = g.registrant_id
  where r.event_id = s.event_id and s.guests_eligible and g.raffle_eligible and r.registration_status <> 'cancelled'
    and (not s.require_payment_verified or r.payment_status in ('verified', 'waived'))
    and exists (select 1 from public.check_ins c where c.guest_id = g.id)
    and not exists (select 1 from public.raffle_draws d where d.session_id = s.id and d.winner_guest_id = g.id)
$$;

create or replace function app_private.prize_json(p public.raffle_prizes) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', p.id, 'order', p.draw_order, 'name', p.name, 'tier', p.tier,
    'sponsor', coalesce((select sp.name from public.sponsors sp where sp.id = p.sponsor_id), p.sponsor_label),
    'quantity', p.quantity,
    'drawn', (select count(*) from public.raffle_draws d where d.prize_id = p.id and d.status <> 'redrawn'),
    'confirmed', (select count(*) from public.raffle_draws d where d.prize_id = p.id and d.status = 'confirmed'),
    'image', app_private.cms_image(p.image_path))
$$;

create or replace function app_private.draw_json(d public.raffle_draws) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', d.id, 'drawNo', d.draw_no, 'prizeId', d.prize_id, 'prizeName', p.name,
    'winnerName', coalesce(g.full_name, app_private.full_name(r)),
    'guestOf', case when g.id is not null then app_private.full_name(r) end,
    'batch', b.year, 'referenceNo', r.registration_no, 'drawnAt', app_private.iso(d.drawn_at),
    'poolSize', d.pool_size, 'operator', st.full_name, 'status', d.status, 'redrawReason', d.redraw_reason,
    'replacesDrawNo', rd.draw_no)
  from public.registrants r
  join public.batches b on b.id = r.batch_id
  join public.raffle_prizes p on p.id = d.prize_id
  left join public.guests g on g.id = d.winner_guest_id
  left join public.staff_users st on st.id = d.operator_id
  left join public.raffle_draws rd on rd.id = d.replaces_draw_id
  where r.id = d.winner_registrant_id
$$;

/**
 * Picks one winner for a prize and records the draw. gen_random_uuid() comes
 * from the server's strong random source, so no one can steer the pick.
 * Callers lock the session row first, so two draws never overlap.
 */
create or replace function app_private.raffle_pick(
  s public.raffle_sessions, p_prize public.raffle_prizes, p_staff public.staff_users, p_replaces uuid)
returns public.raffle_draws
language plpgsql as $$
declare
  v_pool integer;
  v_pick record;
  d public.raffle_draws;
begin
  select count(*) into v_pool from app_private.raffle_pool(s);
  if v_pool = 0 then perform app_private.fail(409, 'No one is left in the pool.'); end if;
  select * into v_pick from app_private.raffle_pool(s) order by gen_random_uuid() limit 1;
  insert into public.raffle_draws (session_id, draw_no, prize_id, winner_registrant_id, winner_guest_id,
                                   pool_size, operator_id, replaces_draw_id)
  values (s.id, coalesce((select max(draw_no) from public.raffle_draws where session_id = s.id), 0) + 1,
          p_prize.id, v_pick.registrant_id, v_pick.guest_id, v_pool, p_staff.id, p_replaces)
  returning * into d;
  return d;
end $$;

-- ---------------------------------------------------------------------
-- CHECK-IN STATION
-- ---------------------------------------------------------------------

/** Live monitor: headline counts, devices, the latest arrivals and the exceptions. */
create or replace function public.admin_checkin_monitor(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('checkin', 'view');
begin
  return jsonb_build_object(
    'gatesOpen', coalesce((select gates_open from public.events where id = p_event_id), false),
    'alumni', jsonb_build_object(
      'checkedIn', (select count(*) from public.check_ins c where c.event_id = p_event_id and c.guest_id is null),
      'expected', (select count(*) from public.registrants r
                   where r.event_id = p_event_id and r.registration_status <> 'cancelled')),
    'guests', jsonb_build_object(
      'checkedIn', (select count(*) from public.check_ins c where c.event_id = p_event_id and c.guest_id is not null),
      'expected', (select count(*) from public.guests g join public.registrants r on r.id = g.registrant_id
                   where r.event_id = p_event_id and r.registration_status <> 'cancelled')),
    'devices', coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'name', d.name, 'staffName', st.full_name, 'staffRole', ro.name, 'status', d.status,
        'checkIns', (select count(*) from public.check_ins c where c.device_id = d.id),
        'unsynced', d.unsynced_count, 'lastSeenAt', app_private.iso(d.last_seen_at))
        order by gt.sort_order, d.name)
      from public.checkin_devices d
      left join public.checkin_gates gt on gt.id = d.gate_id
      left join public.staff_users st on st.id = d.assigned_staff_id
      left join public.roles ro on ro.id = st.role_id
      where d.event_id = p_event_id and d.status <> 'retired'), '[]'::jsonb),
    'latest', coalesce((select jsonb_agg(t.x order by t.at desc) from (
        select c.checked_in_at as at, jsonb_build_object(
          'registrantId', r.id, 'fullName', app_private.full_name(r), 'batch', b.year,
          'gate', coalesce(gt.name, 'Desk'), 'checkedInAt', app_private.iso(c.checked_in_at),
          'guestsIn', (select count(*) from public.check_ins gc where gc.registrant_id = r.id and gc.guest_id is not null)) as x
        from public.check_ins c
        join public.registrants r on r.id = c.registrant_id
        join public.batches b on b.id = r.batch_id
        left join public.checkin_gates gt on gt.id = c.gate_id
        where c.event_id = p_event_id and c.guest_id is null
        order by c.checked_in_at desc limit 6) t), '[]'::jsonb),
    'exceptions', coalesce((select jsonb_agg(t.x order by t.at desc) from (
        select c.checked_in_at as at, jsonb_build_object(
          'id', c.id, 'name', coalesce(gu.full_name, app_private.full_name(r)),
          'guestOf', case when gu.id is not null then app_private.full_name(r) end,
          'method', c.method, 'reason', coalesce(c.override_reason, ''), 'by', st.full_name,
          'checkedInAt', app_private.iso(c.checked_in_at)) as x
        from public.check_ins c
        join public.registrants r on r.id = c.registrant_id
        left join public.guests gu on gu.id = c.guest_id
        left join public.staff_users st on st.id = c.staff_user_id
        where c.event_id = p_event_id and c.method <> 'qr_scan'
        order by c.checked_in_at desc limit 5) t), '[]'::jsonb),
    'syncedAt', app_private.iso(now()));
end $$;

/**
 * Attendance: one row per alumnus, checked in or not, with search, status,
 * gate and batch filters, a page at a time, and attendance by batch.
 */
create or replace function public.admin_attendance(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('checkin', 'view');
  v_event uuid := (p ->> 'eventId')::uuid;
  v_search text := nullif(lower(trim(p ->> 'search')), '');
  v_status text := coalesce(nullif(p ->> 'status', ''), 'checked_in');
  v_gate text := nullif(p ->> 'gate', '');
  v_batch integer := nullif(p ->> 'batch', '')::integer;
  v_page integer := greatest(coalesce((p ->> 'page')::integer, 1), 1);
  v_size integer := least(greatest(coalesce((p ->> 'pageSize')::integer, 20), 1), 200);
  v_total integer;
  v_items jsonb;
begin
  with list as (
    select r.id, r.registration_no, app_private.full_name(r) as full_name, b.year as batch,
           r.payment_status in ('verified', 'waived') as verified,
           c.checked_in_at, case when c.id is not null then coalesce(gt.name, 'Desk') end as gate,
           st.full_name as by_name, c.method,
           (select count(*) from public.check_ins gc where gc.registrant_id = r.id and gc.guest_id is not null) as guests_in,
           (select count(*) from public.guests gg where gg.registrant_id = r.id) as guests_total
    from public.registrants r
    join public.batches b on b.id = r.batch_id
    left join public.check_ins c on c.registrant_id = r.id and c.guest_id is null
    left join public.checkin_gates gt on gt.id = c.gate_id
    left join public.staff_users st on st.id = c.staff_user_id
    where r.event_id = v_event and r.registration_status <> 'cancelled'
  ), filtered as (
    select * from list
    where (v_status = 'all' or (v_status = 'checked_in') = (checked_in_at is not null))
      and (v_gate is null or gate = v_gate)
      and (v_batch is null or batch = v_batch)
      and (v_search is null or position(v_search in lower(full_name)) > 0
           or position(v_search in lower(registration_no)) > 0 or batch::text = v_search)
  )
  select (select count(*) from filtered),
         coalesce((select jsonb_agg(jsonb_build_object(
             'registrantId', f.id, 'referenceNo', f.registration_no, 'fullName', f.full_name, 'batch', f.batch,
             'guestsIn', f.guests_in, 'guestsTotal', f.guests_total, 'paymentVerified', f.verified,
             'checkedInAt', app_private.iso(f.checked_in_at), 'gate', f.gate, 'by', f.by_name, 'method', f.method)
             order by f.checked_in_at desc nulls last, f.full_name)
           from (select * from filtered order by checked_in_at desc nulls last, full_name
                 offset (v_page - 1) * v_size limit v_size) f), '[]'::jsonb)
    into v_total, v_items;

  return jsonb_build_object(
    'items', v_items, 'total', v_total, 'page', v_page, 'pageSize', v_size,
    'alumni', jsonb_build_object(
      'checkedIn', (select count(*) from public.check_ins c where c.event_id = v_event and c.guest_id is null),
      'expected', (select count(*) from public.registrants r
                   where r.event_id = v_event and r.registration_status <> 'cancelled')),
    'gates', coalesce((select jsonb_agg(distinct coalesce(gt.name, 'Desk'))
                       from public.check_ins c left join public.checkin_gates gt on gt.id = c.gate_id
                       where c.event_id = v_event and c.guest_id is null), '[]'::jsonb),
    'batches', coalesce((select jsonb_agg(jsonb_build_object('batch', x.year, 'registered', x.registered,
                                                             'checkedIn', x.checked_in) order by x.year desc)
                         from (select b.year, count(*) as registered, count(c.id) as checked_in
                               from public.registrants r
                               join public.batches b on b.id = r.batch_id
                               left join public.check_ins c on c.registrant_id = r.id and c.guest_id is null
                               where r.event_id = v_event and r.registration_status <> 'cancelled'
                               group by b.year) x), '[]'::jsonb));
end $$;

/**
 * The desk's search. A pass code (the QR's secret) or a full registration
 * number finds that one registration; anything else searches names,
 * registration numbers and batch years. Email and mobile are never searched
 * or returned here.
 */
create or replace function public.admin_checkin_lookup(p_event_id uuid, p_query text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('checkin', 'view');
  v_q text := lower(trim(coalesce(p_query, '')));
  v_exact uuid;
begin
  if length(v_q) < 2 then return '[]'::jsonb; end if;
  select id into v_exact from public.registrants
  where event_id = p_event_id and (qr_token = trim(p_query) or lower(registration_no) = v_q)
  limit 1;
  if v_exact is not null then return jsonb_build_array(app_private.checkin_attendee(v_exact)); end if;
  return coalesce((select jsonb_agg(app_private.checkin_attendee(x.id) order by x.name) from (
      select r.id, app_private.full_name(r) as name
      from public.registrants r
      join public.batches b on b.id = r.batch_id
      where r.event_id = p_event_id
        and (position(v_q in lower(app_private.full_name(r))) > 0
             or position(v_q in lower(r.registration_no)) > 0 or b.year::text = v_q)
      order by app_private.full_name(r) limit 8) x), '[]'::jsonb);
end $$;

create or replace function public.admin_checkin_attendee(p_event_id uuid, p_registrant_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('checkin', 'view');
begin
  if not exists (select 1 from public.registrants where id = p_registrant_id and event_id = p_event_id) then
    perform app_private.fail(404, 'That registration no longer exists.');
  end if;
  return app_private.checkin_attendee(p_registrant_id);
end $$;

/**
 * Checks an alumnus in from the staff desk (if they aren't in yet) with the
 * guests chosen. An unverified payment needs a reason and is logged as an
 * override; found by name is a manual check-in; found by pass code counts as
 * a scan. Desk check-ins have no gate and show as "Desk".
 */
create or replace function public.admin_check_in(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('checkin', 'edit');
  v_event uuid := (p ->> 'eventId')::uuid;
  v_reason text := app_private.cms_text(p, 'reason');
  v_by_code boolean := coalesce((p ->> 'byCode')::boolean, false);
  v_guests uuid[] := coalesce((select array_agg(value::uuid)
                               from jsonb_array_elements_text(coalesce(p -> 'guestIds', '[]'::jsonb))), '{}');
  e public.events;
  r public.registrants;
  v_verified boolean;
  v_method text;
  v_guest_method text;
  v_count integer;
begin
  select * into e from public.events where id = v_event;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  -- Locks the registration so the same person can't be checked in twice at once.
  select * into r from public.registrants where id = (p ->> 'registrantId')::uuid and event_id = v_event for update;
  if r.id is null then perform app_private.fail(404, 'That registration no longer exists.'); end if;
  if not e.gates_open then perform app_private.fail(409, 'The gates are closed. Open them to check people in.'); end if;
  if r.registration_status = 'cancelled' then
    perform app_private.fail(409, 'This registration was cancelled. They can''t be checked in.');
  end if;
  if exists (select 1 from unnest(v_guests) x(id)
             where not exists (select 1 from public.guests g where g.id = x.id and g.registrant_id = r.id)) then
    perform app_private.fail(422, 'That guest isn''t on this registration.');
  end if;

  v_verified := r.payment_status in ('verified', 'waived');
  if not exists (select 1 from public.check_ins where registrant_id = r.id and guest_id is null) then
    if not v_verified and v_reason is null then
      perform app_private.fail(422, 'The payment isn''t verified. Give a reason to let them in anyway.');
    end if;
    v_method := case when not v_verified then 'override' when v_by_code then 'qr_scan' else 'manual_search' end;
    insert into public.check_ins (event_id, registrant_id, attendee_type, staff_user_id, method, override_reason)
    values (v_event, r.id, 'alumni', v_staff.id, v_method,
            case when v_method <> 'qr_scan' then coalesce(v_reason, 'Checked in at the staff desk') end);
    perform app_private.audit(v_event, v_staff, case when v_method = 'override' then 'override_check_in' else 'checked_in' end,
                              'registrants', r.id, app_private.full_name(r), v_reason);
  end if;

  v_guest_method := case when v_by_code and v_verified then 'qr_scan' else 'manual_search' end;
  insert into public.check_ins (event_id, registrant_id, guest_id, attendee_type, staff_user_id, method, override_reason)
  select v_event, r.id, g.id, 'guest', v_staff.id, v_guest_method,
         case when v_guest_method <> 'qr_scan' then coalesce(v_reason, 'Checked in at the staff desk') end
  from public.guests g
  where g.id = any(v_guests) and g.registrant_id = r.id
  on conflict do nothing;
  get diagnostics v_count = row_count;
  if v_count > 0 then
    perform app_private.audit(v_event, v_staff, 'checked_in_guests', 'registrants', r.id, app_private.full_name(r),
                              v_count || case when v_count = 1 then ' guest' else ' guests' end);
  end if;

  return app_private.checkin_attendee(r.id);
end $$;

/**
 * Undoes a check-in: one guest's, or with no guest the whole party's. Not
 * while someone in it holds a raffle draw; undo the draw first.
 */
create or replace function public.admin_undo_check_in(p_registrant_id uuid, p_guest_id uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('checkin', 'edit');
  r public.registrants;
  v_guest text;
  v_count integer;
begin
  select * into r from public.registrants where id = p_registrant_id for update;
  if r.id is null then perform app_private.fail(404, 'That registration no longer exists.'); end if;

  if p_guest_id is null then
    if not exists (select 1 from public.check_ins where registrant_id = r.id and guest_id is null) then
      perform app_private.fail(404, 'They aren''t checked in.');
    end if;
    -- A guest's win is recorded under the alumnus too, so this covers the whole party.
    if exists (select 1 from public.raffle_draws where winner_registrant_id = r.id and status <> 'redrawn') then
      perform app_private.fail(409, 'Someone in this party has won a raffle prize. Undo the draw first.');
    end if;
    delete from public.check_ins where registrant_id = r.id;
    get diagnostics v_count = row_count;
    perform app_private.audit(r.event_id, v_staff, 'undid_check_in', 'registrants', r.id, app_private.full_name(r),
                              v_count || ' check-ins removed');
  else
    select full_name into v_guest from public.guests where id = p_guest_id and registrant_id = r.id;
    if v_guest is null then perform app_private.fail(404, 'That guest isn''t on this registration.'); end if;
    if exists (select 1 from public.raffle_draws where winner_guest_id = p_guest_id and status <> 'redrawn') then
      perform app_private.fail(409, v_guest || ' has won a raffle prize. Undo the draw first.');
    end if;
    delete from public.check_ins where guest_id = p_guest_id;
    if not found then perform app_private.fail(404, 'That guest isn''t checked in.'); end if;
    perform app_private.audit(r.event_id, v_staff, 'undid_check_in', 'guests', p_guest_id, v_guest,
                              'Guest of ' || app_private.full_name(r));
  end if;

  return app_private.checkin_attendee(r.id);
end $$;

/** Opens or closes the gates; while closed, the desk can't check anyone in. */
create or replace function public.admin_set_gates_open(p_event_id uuid, p_open boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('checkin', 'edit');
  e public.events;
begin
  update public.events set gates_open = coalesce(p_open, false) where id = p_event_id returning * into e;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  perform app_private.audit(e.id, v_staff, case when e.gates_open then 'opened_gates' else 'closed_gates' end,
                            'events', e.id, e.name);
end $$;

-- ---------------------------------------------------------------------
-- RAFFLE · DRAW SESSION
-- ---------------------------------------------------------------------

/** The draw session screen: the session and its rules, the pool, prizes and history. */
create or replace function public.admin_raffle_session(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'view');
  s public.raffle_sessions;
begin
  select * into s from public.raffle_sessions where event_id = p_event_id order by created_at limit 1;
  if s.id is null then
    -- No session yet: count the pool by the defaults it will be made with.
    s.event_id := p_event_id;
    s.require_payment_verified := true;
    s.guests_eligible := true;
  end if;
  return jsonb_build_object(
    'name', coalesce(s.name, 'Grand raffle'), 'startsAt', app_private.iso(s.starts_at),
    'status', coalesce(s.status, 'not_started'),
    'operator', (select full_name from public.staff_users where id = s.operator_id),
    'display', coalesce(s.display_status, 'disconnected'),
    'rules', jsonb_build_object('requirePaymentVerified', s.require_payment_verified, 'guestsEligible', s.guests_eligible),
    'pool', (select count(*) from app_private.raffle_pool(s)),
    'prizes', coalesce((select jsonb_agg(app_private.prize_json(p) order by p.draw_order)
                        from public.raffle_prizes p where p.event_id = p_event_id), '[]'::jsonb),
    'draws', coalesce((select jsonb_agg(app_private.draw_json(d) order by d.draw_no desc)
                       from public.raffle_draws d where d.session_id = s.id), '[]'::jsonb));
end $$;

create or replace function public.admin_raffle_save_rules(
  p_event_id uuid, p_require_payment_verified boolean, p_guests_eligible boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  s public.raffle_sessions := app_private.raffle_session_of(p_event_id);
begin
  -- Checked in and one prize per person always hold; the columns say so too.
  update public.raffle_sessions
  set require_payment_verified = coalesce(p_require_payment_verified, true),
      guests_eligible = coalesce(p_guests_eligible, true),
      require_checked_in = true,
      exclude_previous_winners = true
  where id = s.id;
  perform app_private.audit(p_event_id, v_staff, 'updated', 'raffle_sessions', s.id, s.name,
                            'Payment verified ' || case when p_require_payment_verified then 'on' else 'off' end
                            || ', guests ' || case when p_guests_eligible then 'eligible' else 'not eligible' end);
end $$;

/** Draws a winner for a prize. One winner awaits confirmation at a time. */
create or replace function public.admin_raffle_draw(p_event_id uuid, p_prize_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  s public.raffle_sessions := app_private.raffle_session_of(p_event_id);
  pr public.raffle_prizes;
  d public.raffle_draws;
begin
  select * into s from public.raffle_sessions where id = s.id for update;
  select * into pr from public.raffle_prizes where id = p_prize_id and event_id = p_event_id;
  if pr.id is null then perform app_private.fail(404, 'That prize no longer exists.'); end if;
  if exists (select 1 from public.raffle_draws where session_id = s.id and status = 'awaiting') then
    perform app_private.fail(409, 'Confirm or redraw the winner on display first.');
  end if;
  if (select count(*) from public.raffle_draws where prize_id = pr.id and status <> 'redrawn') >= pr.quantity then
    perform app_private.fail(409, 'Every ' || pr.name || ' has been drawn.');
  end if;
  d := app_private.raffle_pick(s, pr, v_staff, null);
  perform app_private.audit(p_event_id, v_staff, 'drew_prize', 'raffle_draws', d.id,
                            'Draw ' || d.draw_no || ' · ' || pr.name, app_private.draw_json(d) ->> 'winnerName');
  return app_private.draw_json(d);
end $$;

/** The winner came up to claim it. */
create or replace function public.admin_raffle_confirm(p_draw_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  d public.raffle_draws;
  s public.raffle_sessions;
begin
  select * into d from public.raffle_draws where id = p_draw_id for update;
  if d.id is null then perform app_private.fail(404, 'That draw no longer exists.'); end if;
  if d.status <> 'awaiting' then perform app_private.fail(409, 'Only the winner on display can be confirmed.'); end if;
  update public.raffle_draws set status = 'confirmed', confirmed_at = now() where id = d.id returning * into d;
  select * into s from public.raffle_sessions where id = d.session_id;
  perform app_private.audit(s.event_id, v_staff, 'confirmed_winner', 'raffle_draws', d.id,
                            'Draw ' || d.draw_no || ' · ' || (app_private.draw_json(d) ->> 'prizeName'),
                            app_private.draw_json(d) ->> 'winnerName');
  return app_private.draw_json(d);
end $$;

/**
 * Sets the winner on display aside (say, not present) and draws again for the
 * same prize. If no one is left, nothing changes.
 */
create or replace function public.admin_raffle_redraw(p_draw_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  v_reason text := nullif(trim(p_reason), '');
  d public.raffle_draws;
  s public.raffle_sessions;
  pr public.raffle_prizes;
  v_new public.raffle_draws;
begin
  if v_reason is null then perform app_private.fail(400, 'Say why the prize is drawn again.'); end if;
  select * into d from public.raffle_draws where id = p_draw_id;
  if d.id is null then perform app_private.fail(404, 'That draw no longer exists.'); end if;
  select * into s from public.raffle_sessions where id = d.session_id for update;
  select * into d from public.raffle_draws where id = p_draw_id for update;
  if d.status <> 'awaiting' then perform app_private.fail(409, 'Only the winner on display can be redrawn.'); end if;
  update public.raffle_draws set status = 'redrawn', redraw_reason = v_reason where id = d.id;
  select * into pr from public.raffle_prizes where id = d.prize_id;
  -- Fails (and undoes the update above) when no one else is left.
  v_new := app_private.raffle_pick(s, pr, v_staff, d.id);
  perform app_private.audit(s.event_id, v_staff, 'redrew_prize', 'raffle_draws', d.id,
                            'Draw ' || d.draw_no || ' · ' || pr.name, v_reason);
  return app_private.draw_json(v_new);
end $$;

/** Takes a draw back, as if it never happened: the winner rejoins the pool. */
create or replace function public.admin_raffle_undo_draw(p_draw_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  d public.raffle_draws;
  s public.raffle_sessions;
  v_label text;
  v_winner text;
begin
  select * into d from public.raffle_draws where id = p_draw_id for update;
  if d.id is null then perform app_private.fail(404, 'That draw no longer exists.'); end if;
  if d.status = 'redrawn' then perform app_private.fail(409, 'A redrawn pick is already set aside.'); end if;
  select * into s from public.raffle_sessions where id = d.session_id;
  v_label := 'Draw ' || d.draw_no || ' · ' || (app_private.draw_json(d) ->> 'prizeName');
  v_winner := app_private.draw_json(d) ->> 'winnerName';
  delete from public.raffle_draws where id = d.id;
  perform app_private.audit(s.event_id, v_staff, 'undid_draw', 'raffle_draws', d.id, v_label, v_winner);
end $$;

-- ---------------------------------------------------------------------
-- RAFFLE · PRIZES
-- ---------------------------------------------------------------------

create or replace function public.admin_raffle_prizes(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('raffle', 'view');
begin
  return coalesce((select jsonb_agg(app_private.prize_json(p) order by p.draw_order)
                   from public.raffle_prizes p where p.event_id = p_event_id), '[]'::jsonb);
end $$;

/**
 * Creates (no id; drawn last) or updates a prize. The sponsor is free text;
 * when it names one of the event's sponsors, the prize is linked to it.
 */
create or replace function public.admin_save_raffle_prize(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_event uuid := (p ->> 'eventId')::uuid;
  v_name text := app_private.cms_text(p, 'name');
  v_tier text := p ->> 'tier';
  v_quantity integer := nullif(p ->> 'quantity', '')::integer;
  v_sponsor text := app_private.cms_text(p, 'sponsor');
  v_sponsor_id uuid;
  v_drawn integer;
  pr public.raffle_prizes;
begin
  if v_name is null then perform app_private.fail(400, 'Name the prize.'); end if;
  if v_tier is null or v_tier not in ('minor', 'major', 'grand') then
    perform app_private.fail(400, 'Choose minor, major or grand.');
  end if;
  if v_quantity is null or v_quantity < 1 then perform app_private.fail(400, 'Give at least one.'); end if;
  select sp.id into v_sponsor_id from public.sponsors sp
  where sp.event_id = v_event and lower(sp.name) = lower(v_sponsor) limit 1;

  if v_id is null then
    if not exists (select 1 from public.events where id = v_event) then
      perform app_private.fail(404, 'That event no longer exists.');
    end if;
    insert into public.raffle_prizes (event_id, draw_order, name, tier, sponsor_id, sponsor_label, quantity, image_path)
    values (v_event, coalesce((select max(draw_order) from public.raffle_prizes where event_id = v_event), 0) + 1,
            v_name, v_tier, v_sponsor_id, v_sponsor, v_quantity, app_private.cms_text(p, 'imagePath'))
    returning * into pr;
  else
    select count(*) into v_drawn from public.raffle_draws where prize_id = v_id and status <> 'redrawn';
    if v_quantity < v_drawn then
      perform app_private.fail(422, v_drawn || ' already drawn; the quantity can''t go below that.');
    end if;
    update public.raffle_prizes
    set name = v_name, tier = v_tier, sponsor_id = v_sponsor_id, sponsor_label = v_sponsor, quantity = v_quantity,
        image_path = app_private.cms_text(p, 'imagePath')
    where id = v_id returning * into pr;
    if pr.id is null then perform app_private.fail(404, 'That prize no longer exists.'); end if;
  end if;
  perform app_private.audit(pr.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'raffle_prizes', pr.id, pr.name, pr.quantity || ' × ' || pr.tier);
  return app_private.prize_json(pr);
end $$;

/** Swaps a prize with the one before or after it in the draw order. */
create or replace function public.admin_move_raffle_prize(p_id uuid, p_direction text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  pr public.raffle_prizes;
  v_other public.raffle_prizes;
begin
  select * into pr from public.raffle_prizes where id = p_id;
  if pr.id is null then perform app_private.fail(404, 'That prize no longer exists.'); end if;
  if p_direction = 'up' then
    select * into v_other from public.raffle_prizes
    where event_id = pr.event_id and draw_order < pr.draw_order order by draw_order desc limit 1;
  else
    select * into v_other from public.raffle_prizes
    where event_id = pr.event_id and draw_order > pr.draw_order order by draw_order limit 1;
  end if;
  if v_other.id is null then return; end if;
  -- (event_id, draw_order) is unique and checked row by row, so park one first.
  update public.raffle_prizes set draw_order = -1 where id = pr.id;
  update public.raffle_prizes set draw_order = pr.draw_order where id = v_other.id;
  update public.raffle_prizes set draw_order = v_other.draw_order where id = pr.id;
  perform app_private.audit(pr.event_id, v_staff, 'reordered', 'raffle_prizes', pr.id, pr.name,
                            'Now drawn ' || case when p_direction = 'up' then 'earlier' else 'later' end);
end $$;

/** Removes a prize no one has been drawn for, and closes the gap in the order. */
create or replace function public.admin_delete_raffle_prize(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('raffle', 'edit');
  pr public.raffle_prizes;
begin
  select * into pr from public.raffle_prizes where id = p_id;
  if pr.id is null then perform app_private.fail(404, 'That prize no longer exists.'); end if;
  if exists (select 1 from public.raffle_draws where prize_id = pr.id) then
    perform app_private.fail(409, 'Prizes already drawn can''t be removed.');
  end if;
  delete from public.raffle_prizes where id = pr.id;
  -- Two steps for the same row-by-row uniqueness reason as moving.
  update public.raffle_prizes set draw_order = -draw_order
  where event_id = pr.event_id and draw_order > pr.draw_order;
  update public.raffle_prizes set draw_order = -draw_order - 1
  where event_id = pr.event_id and draw_order < 0;
  perform app_private.audit(pr.event_id, v_staff, 'deleted', 'raffle_prizes', pr.id, pr.name);
end $$;

-- ---------------------------------------------------------------------
-- DATA AND STORAGE
-- ---------------------------------------------------------------------

-- The sample prizes point at photos that were never uploaded; clear them so
-- no broken images show. Uploads from the app sit in dated folders.
update public.raffle_prizes set image_path = null
where id::text like '51000000-0000-4000-8000-%' and image_path like 'raffle/%' and image_path not like 'raffle/%/%';

-- Raffle operators upload prize photos without needing CMS rights.
do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'storage') then return; end if;
  execute 'drop policy if exists "raffle images: raffle staff manage" on storage.objects';
  execute $p$create policy "raffle images: raffle staff manage" on storage.objects for all to authenticated
    using (bucket_id = 'raffle' and public.has_permission('raffle', 'edit'))
    with check (bucket_id = 'raffle' and public.has_permission('raffle', 'edit'))$p$;
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_checkin_monitor(uuid)', 'public.admin_attendance(jsonb)', 'public.admin_checkin_lookup(uuid, text)',
    'public.admin_checkin_attendee(uuid, uuid)', 'public.admin_check_in(jsonb)', 'public.admin_undo_check_in(uuid, uuid)',
    'public.admin_set_gates_open(uuid, boolean)',
    'public.admin_raffle_session(uuid)', 'public.admin_raffle_save_rules(uuid, boolean, boolean)',
    'public.admin_raffle_draw(uuid, uuid)', 'public.admin_raffle_confirm(uuid)', 'public.admin_raffle_redraw(uuid, text)',
    'public.admin_raffle_undo_draw(uuid)',
    'public.admin_raffle_prizes(uuid)', 'public.admin_save_raffle_prize(jsonb)', 'public.admin_move_raffle_prize(uuid, text)',
    'public.admin_delete_raffle_prize(uuid)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
