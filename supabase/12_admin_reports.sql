-- =====================================================================
-- 12 · STAFF REPORTS AND EXPORTS
-- What the staff app's Reports section calls: Registrations, Payments,
-- Attendance and Raffle reports, and the Exports page. Run once in
-- Supabase → SQL Editor, after 08_admin_cms.sql (it uses app_private.audit
-- from 08). Safe to run again. Read-only apart from the audit rows that
-- exports write.
--
-- Reports need the Roles matrix's "reports" module (view); exports need
-- "exports" (view), and every export is written to the audit log with who
-- ran it and when, as the Exports page promises.
--
-- Dates are counted in Manila time.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

create or replace function app_private.manila(p timestamptz) returns timestamp
language sql immutable as $$ select p at time zone 'Asia/Manila' $$;

/** Whether a time falls in the report's date range; no range means the whole event. */
create or replace function app_private.in_range(p timestamptz, p_from date, p_to date) returns boolean
language sql immutable as $$
  select (p_from is null or app_private.manila(p)::date >= p_from)
     and (p_to is null or app_private.manila(p)::date <= p_to)
$$;

create or replace function app_private.payment_status_label(p text) returns text
language sql immutable as $$
  select case p
    when 'pending_verification' then 'Pending' when 'verified' then 'Verified' when 'rejected' then 'Rejected'
    when 'refund_pending' then 'Refund pending' when 'refunded' then 'Refunded' else initcap(replace(p, '_', ' ')) end
$$;

-- ---------------------------------------------------------------------
-- REPORTS
-- ---------------------------------------------------------------------

create or replace function public.admin_report_registrations(p_event_id uuid, p_from date default null, p_to date default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('reports', 'view');
begin
  return (
    with r as (
      select x.*, b.year as batch_year, t.name as type_name
      from public.registrants x
      join public.batches b on b.id = x.batch_id
      join public.registration_types t on t.id = x.registration_type_id
      where x.event_id = p_event_id and app_private.in_range(x.created_at, p_from, p_to)
    )
    select jsonb_build_object(
      'registrations', (select count(*) from r where registration_status <> 'cancelled'),
      -- Confirmed once the payment is verified or waived, as public_batch_ranking() counts it.
      'confirmed', (select count(*) from r where registration_status <> 'cancelled' and payment_status in ('verified', 'waived')),
      'cancelled', (select count(*) from r where registration_status = 'cancelled'),
      'duplicatesResolved', (select count(*) from public.audit_logs a
                             where a.event_id = p_event_id and a.action in ('merged_duplicate', 'resolved_duplicate')
                               and app_private.in_range(a.created_at, p_from, p_to)),
      'perWeek', coalesce((select jsonb_agg(jsonb_build_object('weekStart', w.week_start, 'count', w.n) order by w.week_start)
                           from (select date_trunc('week', app_private.manila(created_at))::date week_start, count(*) n
                                 from r where registration_status <> 'cancelled' group by 1) w), '[]'::jsonb),
      'byType', coalesce((select jsonb_agg(jsonb_build_object('label', t.name, 'count', coalesce(c.n, 0)) order by t.sort_order)
                          from public.registration_types t
                          left join (select registration_type_id, count(*) n from r
                                     where registration_status <> 'cancelled' group by 1) c on c.registration_type_id = t.id
                          where t.event_id = p_event_id), '[]'::jsonb),
      'byBatch', coalesce((select jsonb_agg(jsonb_build_object('batch', y.batch_year, 'count', y.n) order by y.n desc, y.batch_year desc)
                           from (select batch_year, count(*) n from r where registration_status <> 'cancelled' group by 1) y),
                          '[]'::jsonb)));
end $$;

create or replace function public.admin_report_payments(p_event_id uuid, p_from date default null, p_to date default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('reports', 'view');
begin
  return (
    with p as (
      select x.*, m.code as method_code, m.name as method_name
      from public.payments x join public.payment_methods m on m.id = x.payment_method_id
      where x.event_id = p_event_id and app_private.in_range(x.submitted_at, p_from, p_to)
    ),
    v as (select * from p where status = 'verified')
    select jsonb_build_object(
      'collected', coalesce((select sum(amount_paid) from v), 0),
      'pending', jsonb_build_object(
        'count', (select count(*) from p where status = 'pending_verification'),
        'declared', coalesce((select sum(amount_paid) from p where status = 'pending_verification'), 0)),
      'rejected', (select count(*) from p where status = 'rejected'),
      'averagePerRegistration', coalesce((select round(sum(amount_paid) / nullif(count(distinct registrant_id), 0)) from v), 0),
      'byMethod', coalesce((select jsonb_agg(jsonb_build_object('method', app_private.fe_method(m.code), 'label', m.name,
                                                                'amount', coalesce(s.amount, 0)) order by m.sort_order)
                            from public.payment_methods m
                            left join (select payment_method_id, sum(amount_paid) amount from v group by 1) s
                              on s.payment_method_id = m.id
                            where m.event_id = p_event_id), '[]'::jsonb),
      'byStatus', coalesce((select jsonb_agg(jsonb_build_object('status', s.status, 'label', app_private.payment_status_label(s.status),
                                                                'count', s.n, 'amount', s.amount)
                                             order by array_position(array['verified', 'pending_verification', 'rejected',
                                                                           'refund_pending', 'refunded'], s.status))
                            from (select status, count(*) n, sum(amount_paid) amount from p group by 1) s), '[]'::jsonb)));
end $$;

create or replace function public.admin_report_attendance(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('reports', 'view');
  e public.events;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  return (
    with c as (select * from public.check_ins where event_id = p_event_id),
    hours as (select extract(hour from app_private.manila(checked_in_at))::int hr, count(*) n from c group by 1)
    select jsonb_build_object(
      'eventDate', e.event_date,
      'checkedIn', (select count(*) from c where attendee_type = 'alumni'),
      'registered', (select count(*) from public.registrants where event_id = p_event_id and registration_status <> 'cancelled'),
      'guestsIn', (select count(*) from c where attendee_type = 'guest'),
      'guestsRegistered', (select count(*) from public.guests g join public.registrants r on r.id = g.registrant_id
                           where r.event_id = p_event_id and r.registration_status <> 'cancelled'),
      'peak', (select jsonb_build_object('hour', hr, 'count', n) from hours order by n desc, hr limit 1),
      'overrides', (select count(*) from c where method = 'override'),
      'perHour', coalesce((select jsonb_agg(jsonb_build_object('hour', hr, 'count', n) order by hr) from hours), '[]'::jsonb),
      'byGate', coalesce((select jsonb_agg(jsonb_build_object('gate', coalesce(gt.name, 'No gate'), 'count', x.n)
                                           order by x.n desc)
                          from (select gate_id, count(*) n from c group by 1) x
                          left join public.checkin_gates gt on gt.id = x.gate_id), '[]'::jsonb)));
end $$;

create or replace function public.admin_report_raffle(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('reports', 'view');
begin
  return (
    with d as (
      select dr.*, pr.name as prize_name,
             coalesce(g.full_name, app_private.full_name(r)) as winner_name, b.year as batch_year
      from public.raffle_draws dr
      join public.raffle_sessions s on s.id = dr.session_id
      join public.raffle_prizes pr on pr.id = dr.prize_id
      join public.registrants r on r.id = dr.winner_registrant_id
      left join public.guests g on g.id = dr.winner_guest_id
      left join public.batches b on b.id = r.batch_id
      where s.event_id = p_event_id
    )
    select jsonb_build_object(
      'draws', (select count(*) from d),
      'prizes', coalesce((select sum(quantity) from public.raffle_prizes where event_id = p_event_id), 0),
      'confirmed', (select count(*) from d where status = 'confirmed'),
      'redrawn', (select count(*) from d where status = 'redrawn'),
      'operatorName', (select su.full_name from d join public.staff_users su on su.id = d.operator_id
                       group by su.full_name order by count(*) desc limit 1),
      'rows', coalesce((select jsonb_agg(jsonb_build_object(
                  'drawNo', draw_no, 'prize', prize_name, 'winner', winner_name, 'batch', batch_year,
                  'drawnAt', app_private.iso(drawn_at), 'pool', pool_size, 'status', status,
                  'redrawReason', coalesce(redraw_reason,
                                           (select 'Replaced draw ' || o.draw_no from public.raffle_draws o where o.id = d.replaces_draw_id))))
                order by drawn_at desc, draw_no desc) from d), '[]'::jsonb)));
end $$;

-- ---------------------------------------------------------------------
-- EXPORTS
-- ---------------------------------------------------------------------

/** When each export was last run, and by whom, from the audit log. */
create or replace function public.admin_export_history(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('exports', 'view');
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'kind', x.record_label, 'lastExportedAt', app_private.iso(x.created_at), 'lastExportedBy', x.full_name))
    from (select distinct on (a.record_label) a.record_label, a.created_at, su.full_name
          from public.audit_logs a left join public.staff_users su on su.id = a.staff_user_id
          where a.event_id = p_event_id and a.action = 'exported' and a.record_type = 'exports'
          order by a.record_label, a.created_at desc) x), '[]'::jsonb);
end $$;

/** One export as a header row and data rows; logged to the audit log. */
create or replace function public.admin_export(p_event_id uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('exports', 'view');
  v_columns text[];
  v_rows jsonb;
begin
  if not exists (select 1 from public.events where id = p_event_id) then
    perform app_private.fail(404, 'That event no longer exists.');
  end if;

  case p_kind
  when 'registrants' then
    v_columns := array['Reference no.', 'Last name', 'First name', 'Batch', 'Email', 'Mobile', 'City', 'Type', 'Guests',
                       'Amount', 'Registration', 'Payment', 'Registered at'];
    select coalesce(jsonb_agg(jsonb_build_array(r.registration_no, r.last_name, r.first_name, b.year, r.email, r.mobile, r.city,
             t.name, (select count(*) from public.guests g where g.registrant_id = r.id), r.total_amount,
             r.registration_status, r.payment_status, app_private.iso(r.created_at)) order by r.last_name, r.first_name), '[]'::jsonb)
      into v_rows
    from public.registrants r join public.batches b on b.id = r.batch_id
    join public.registration_types t on t.id = r.registration_type_id
    where r.event_id = p_event_id;
  when 'guests' then
    v_columns := array['Guest', 'Relationship', 'Meal', 'Raffle eligible', 'Registered by', 'Reference no.', 'Batch'];
    select coalesce(jsonb_agg(jsonb_build_array(g.full_name, g.relationship, g.meal, g.raffle_eligible,
             app_private.full_name(r), r.registration_no, b.year) order by r.last_name, g.full_name), '[]'::jsonb)
      into v_rows
    from public.guests g join public.registrants r on r.id = g.registrant_id join public.batches b on b.id = r.batch_id
    where r.event_id = p_event_id and r.registration_status <> 'cancelled';
  when 'payments' then
    v_columns := array['Reference no.', 'Registrant', 'Method', 'Expected', 'Paid', 'Payment ref.', 'Paid on', 'Status',
                       'Submitted at', 'Reviewed by', 'Reviewed at', 'Rejection reason'];
    select coalesce(jsonb_agg(jsonb_build_array(r.registration_no, app_private.full_name(r), m.name, p.amount_expected,
             p.amount_paid, p.reference_no, p.paid_on, app_private.payment_status_label(p.status), app_private.iso(p.submitted_at),
             su.full_name, app_private.iso(p.reviewed_at), p.rejection_reason) order by p.submitted_at), '[]'::jsonb)
      into v_rows
    from public.payments p join public.registrants r on r.id = p.registrant_id
    join public.payment_methods m on m.id = p.payment_method_id
    left join public.staff_users su on su.id = p.reviewed_by
    where p.event_id = p_event_id;
  when 'attendance' then
    v_columns := array['Checked in at', 'Name', 'Attendee', 'Reference no.', 'Batch', 'Gate', 'Method', 'Override reason', 'Staff'];
    select coalesce(jsonb_agg(jsonb_build_array(app_private.iso(c.checked_in_at), coalesce(g.full_name, app_private.full_name(r)),
             c.attendee_type, r.registration_no, b.year, gt.name, c.method, c.override_reason, su.full_name)
             order by c.checked_in_at), '[]'::jsonb)
      into v_rows
    from public.check_ins c join public.registrants r on r.id = c.registrant_id
    join public.batches b on b.id = r.batch_id
    left join public.guests g on g.id = c.guest_id
    left join public.checkin_gates gt on gt.id = c.gate_id
    left join public.staff_users su on su.id = c.staff_user_id
    where c.event_id = p_event_id;
  when 'raffle_winners' then
    v_columns := array['Draw', 'Prize', 'Winner', 'Reference no.', 'Batch', 'Drawn at', 'Pool', 'Status', 'Redraw reason', 'Operator'];
    select coalesce(jsonb_agg(jsonb_build_array(d.draw_no, pr.name, coalesce(g.full_name, app_private.full_name(r)),
             r.registration_no, b.year, app_private.iso(d.drawn_at), d.pool_size, d.status, d.redraw_reason, su.full_name)
             order by d.drawn_at), '[]'::jsonb)
      into v_rows
    from public.raffle_draws d join public.raffle_sessions s on s.id = d.session_id
    join public.raffle_prizes pr on pr.id = d.prize_id
    join public.registrants r on r.id = d.winner_registrant_id
    join public.batches b on b.id = r.batch_id
    left join public.guests g on g.id = d.winner_guest_id
    left join public.staff_users su on su.id = d.operator_id
    where s.event_id = p_event_id;
  when 'shirts_meals' then
    -- Counts for suppliers: no names, as the page says.
    v_columns := array['Item', 'Choice', 'Count'];
    select coalesce(jsonb_agg(jsonb_build_array(x.item, x.choice, x.n) order by x.item, x.choice), '[]'::jsonb) into v_rows
    from (
      select 'Shirt' item, coalesce(r.shirt_size, 'Not given') choice, count(*) n
      from public.registrants r where r.event_id = p_event_id and r.registration_status <> 'cancelled' group by 2
      union all
      select 'Meal', coalesce(m.meal, 'regular'), count(*)
      from (select r.meal from public.registrants r where r.event_id = p_event_id and r.registration_status <> 'cancelled'
            union all
            select g.meal from public.guests g join public.registrants r on r.id = g.registrant_id
            where r.event_id = p_event_id and r.registration_status <> 'cancelled') m group by 2
    ) x;
  else
    perform app_private.fail(400, 'That export doesn''t exist.');
  end case;

  perform app_private.audit(p_event_id, v_staff, 'exported', 'exports', null, p_kind,
                            jsonb_array_length(v_rows) || ' rows');
  return jsonb_build_object(
    'fileName', 'spct-' || replace(p_kind, '_', '-') || '-' || to_char(app_private.manila(now()), 'YYYY-MM-DD') || '.csv',
    'columns', to_jsonb(v_columns),
    'rows', v_rows);
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_report_registrations(uuid, date, date)', 'public.admin_report_payments(uuid, date, date)',
    'public.admin_report_attendance(uuid)', 'public.admin_report_raffle(uuid)',
    'public.admin_export_history(uuid)', 'public.admin_export(uuid, text)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
