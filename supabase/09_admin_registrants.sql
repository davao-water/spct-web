-- =====================================================================
-- 09 · STAFF REGISTRANTS AND PAYMENTS
-- What the staff app's Registrants (All registrants, a registrant's
-- record, Guests, Batches) and Payments screens call. Run once in
-- Supabase → SQL Editor, after 08_admin_cms.sql (it uses 08's
-- app_private.audit and app_private.cms_text). Safe to run again.
--
-- Registrant functions check the Roles matrix's "registrants" module and
-- payment functions its "payments" module: view to read, edit to change.
-- Every change is written to the audit log. Guest changes and status
-- changes are logged against the registrant (record_type 'registrants'),
-- so a registrant's Activity reads them back with one lookup; payment
-- changes against the payment, as admin_review_payment (05) already does.
--
-- Payment state follows 03's trigger: the newest payment sets
-- registrants.payment_status, and a verified one confirms a pending
-- registration. A waiver has no payment row, so it is set directly.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

/** What a registration costs: the type's fee plus each guest at the type's guest rate. */
create or replace function app_private.reg_reprice(p_registrant_id uuid) returns void
language sql as $$
  update public.registrants r
     set total_amount = t.base_fee + t.guest_fee * (select count(*) from public.guests g where g.registrant_id = r.id)
    from public.registration_types t
   where r.id = p_registrant_id and t.id = r.registration_type_id
$$;

create or replace function app_private.reg_relationship(p text) returns text
language sql immutable as $$
  select case when p in ('spouse_partner', 'child', 'sibling', 'parent', 'friend', 'other') then p else 'other' end
$$;

create or replace function app_private.reg_meal(p text) returns text
language sql immutable as $$
  select case when p in ('regular', 'vegetarian', 'no_pork') then p end
$$;

/** The digits of a mobile number, so "+63 917 555 0101" and "09175550101" can be compared. */
create or replace function app_private.reg_digits(p text) returns text
language sql immutable as $$ select nullif(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '') $$;

/** One row of All registrants. */
create or replace function app_private.reg_row(p_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', r.id, 'referenceNo', r.registration_no, 'fullName', app_private.full_name(r),
    'batch', (select b.year from public.batches b where b.id = r.batch_id),
    'typeName', (select t.name from public.registration_types t where t.id = r.registration_type_id),
    'guests', (select count(*) from public.guests g where g.registrant_id = r.id),
    'registrationStatus', r.registration_status,
    'paymentStatus', r.payment_status,
    'checkedInAt', app_private.iso((select min(c.checked_in_at) from public.check_ins c
                                    where c.registrant_id = r.id and c.guest_id is null)),
    'createdAt', app_private.iso(r.created_at),
    'proofId', (select p.id from public.payments p
                where p.registrant_id = r.id and p.status = 'pending_verification' order by p.submitted_at limit 1))
  from public.registrants r where r.id = p_id
$$;

create or replace function app_private.reg_guest(p_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', g.id, 'registrantId', g.registrant_id, 'fullName', g.full_name, 'relationship', g.relationship,
    'meal', g.meal, 'mobile', g.mobile, 'raffleEligible', g.raffle_eligible,
    'checkedInAt', app_private.iso((select min(c.checked_in_at) from public.check_ins c where c.guest_id = g.id)))
  from public.guests g where g.id = p_id
$$;

/** One payment record. `proofPath` is turned into a signed link by the app. */
create or replace function app_private.reg_payment(p_id uuid) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', p.id, 'registrantId', p.registrant_id, 'referenceNo', r.registration_no, 'fullName', app_private.full_name(r),
    'batch', b.year, 'method', coalesce(app_private.fe_method(m.code), m.name),
    'amountExpected', p.amount_expected, 'amountPaid', p.amount_paid,
    'reference', p.reference_no, 'paidOn', to_char(p.paid_on, 'YYYY-MM-DD'),
    'status', p.status, 'submittedAt', app_private.iso(p.submitted_at),
    'hasProof', p.proof_path is not null,
    'fileName', regexp_replace(p.proof_path, '^.*/', ''), 'proofPath', p.proof_path,
    'loggedBy', (select s.full_name from public.staff_users s where s.id = p.logged_by),
    'reviewedBy', (select s.full_name from public.staff_users s where s.id = p.reviewed_by),
    'reviewedAt', app_private.iso(p.reviewed_at),
    'rejectionReason', p.rejection_reason)
  from public.payments p
  join public.registrants r on r.id = p.registrant_id
  join public.batches b on b.id = r.batch_id
  join public.payment_methods m on m.id = p.payment_method_id
  where p.id = p_id
$$;

/** A registrant's whole record: profile, registration, guests, payments and activity. */
create or replace function app_private.reg_detail(p_id uuid) returns jsonb
language plpgsql stable as $$
declare
  r public.registrants;
  t public.registration_types;
  v_gate text;
  v_checked_at timestamptz;
begin
  select * into r from public.registrants where id = p_id;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  select * into t from public.registration_types where id = r.registration_type_id;
  select g.name, c.checked_in_at into v_gate, v_checked_at
    from public.check_ins c left join public.checkin_gates g on g.id = c.gate_id
   where c.registrant_id = r.id and c.guest_id is null
   order by c.checked_in_at limit 1;

  return jsonb_build_object(
    'id', r.id, 'eventId', r.event_id, 'referenceNo', r.registration_no, 'fullName', app_private.full_name(r),
    'firstName', r.first_name, 'middleName', r.middle_name, 'lastName', r.last_name, 'suffix', r.suffix,
    'nickname', r.nickname, 'email', r.email, 'mobile', r.mobile, 'city', r.city, 'country', r.country,
    'batch', (select b.year from public.batches b where b.id = r.batch_id),
    'department', r.department, 'program', r.program_course, 'studentNo', r.student_no, 'section', r.section,
    'showOnBatch', r.show_name_on_batch,
    'typeId', t.id, 'typeName', t.name,
    'shirtSize', r.shirt_size, 'meal', r.meal, 'accessibility', r.accessibility_needs, 'instructions', r.special_instructions,
    'totalAmount', r.total_amount,
    'amountPaid', coalesce((select sum(p.amount_paid) from public.payments p
                            where p.registrant_id = r.id and p.status = 'verified'), 0),
    'registrationStatus', r.registration_status, 'paymentStatus', r.payment_status,
    'raffleEligible', r.raffle_eligible,
    'checkIn', case when v_checked_at is not null then
                 jsonb_build_object('at', app_private.iso(v_checked_at), 'gate', coalesce(v_gate, 'Desk')) end,
    'createdAt', app_private.iso(r.created_at), 'updatedAt', app_private.iso(r.updated_at),
    'guests', coalesce((select jsonb_agg(app_private.reg_guest(g.id) order by g.created_at, g.full_name)
                        from public.guests g where g.registrant_id = r.id), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(app_private.reg_payment(p.id) order by p.submitted_at desc, p.created_at desc)
                          from public.payments p where p.registrant_id = r.id), '[]'::jsonb),
    'proofId', (select p.id from public.payments p
                where p.registrant_id = r.id and p.status = 'pending_verification' order by p.submitted_at limit 1),
    'activity', coalesce((select jsonb_agg(x.item order by x.at desc) from (
        -- Staff actions on the registrant and on its payments. Notes come
        -- from registrant_notes below, with their text.
        select a.created_at at, jsonb_build_object('id', a.id, 'action', a.action, 'by', s.full_name,
                 'at', app_private.iso(a.created_at), 'details', a.details) item
          from public.audit_logs a left join public.staff_users s on s.id = a.staff_user_id
         where a.action <> 'note_added'
           and ((a.record_type = 'registrants' and a.record_id = r.id)
             or (a.record_type = 'payments' and a.record_id in (select p.id from public.payments p where p.registrant_id = r.id)))
        union all
        select n.created_at, jsonb_build_object('id', n.id, 'action', 'note', 'by', s.full_name,
                 'at', app_private.iso(n.created_at), 'details', n.note)
          from public.registrant_notes n left join public.staff_users s on s.id = n.staff_user_id
         where n.registrant_id = r.id
        union all
        select p.submitted_at, jsonb_build_object('id', 'submitted-' || p.id, 'action', 'payment_submitted', 'by', 'registrant',
                 'at', app_private.iso(p.submitted_at), 'details', app_private.peso(p.amount_paid))
          from public.payments p where p.registrant_id = r.id and p.logged_by is null
        union all
        select r.created_at, jsonb_build_object('id', 'registered-' || r.id, 'action', 'registered',
                 'at', app_private.iso(r.created_at))
      ) x), '[]'::jsonb));
end $$;

/** Adds one guest from the form's JSON. */
create or replace function app_private.reg_insert_guest(p_registrant_id uuid, g jsonb) returns uuid
language plpgsql as $$
declare v_id uuid;
begin
  if app_private.cms_text(g, 'fullName') is null then perform app_private.fail(400, 'Enter each guest''s name.'); end if;
  insert into public.guests (registrant_id, full_name, relationship, meal, mobile, raffle_eligible)
  values (p_registrant_id, app_private.cms_text(g, 'fullName'), app_private.reg_relationship(g ->> 'relationship'),
          coalesce(app_private.reg_meal(g ->> 'meal'), 'regular'), app_private.cms_text(g, 'mobile'),
          coalesce((g ->> 'raffleEligible')::boolean, true))
  returning id into v_id;
  return v_id;
end $$;

revoke all on all functions in schema app_private from public;

-- ---------------------------------------------------------------------
-- REGISTRANTS
-- ---------------------------------------------------------------------

/** All registrants: search, filters, a page at a time, with the event's counts and possible duplicates. */
create or replace function public.admin_registrant_rows(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_event uuid := nullif(p ->> 'eventId', '')::uuid;
  v_search text := lower(app_private.cms_text(p, 'search'));
  v_digits text := app_private.reg_digits(p ->> 'search');
  v_reg text := app_private.cms_text(p, 'registration');
  v_pay text := app_private.cms_text(p, 'payment');
  v_batch integer := nullif(p ->> 'batch', '')::integer;
  v_type uuid := nullif(p ->> 'typeId', '')::uuid;
  v_dups boolean := coalesce((p ->> 'duplicatesOnly')::boolean, false);
  v_page integer := greatest(coalesce((p ->> 'page')::integer, 1), 1);
  v_size integer := least(greatest(coalesce((p ->> 'pageSize')::integer, 10), 1), 200);
  v_result jsonb;
begin
  perform app_private.require('registrants', 'view');
  with live as (
    select r.id, lower(r.email) email, app_private.reg_digits(r.mobile) mobile,
           lower(r.first_name || ' ' || r.last_name) name_key, r.batch_id
      from public.registrants r where r.event_id = v_event and r.registration_status <> 'cancelled'
  ), dup_email as (
    select email k from live group by email having count(*) > 1
  ), dup_mobile as (
    select mobile k from live where mobile is not null group by mobile having count(*) > 1
  ), dup_name as (
    select name_key, batch_id from live group by name_key, batch_id having count(*) > 1
  ), flagged as (
    select l.id from live l
     where l.email in (select k from dup_email) or l.mobile in (select k from dup_mobile)
        or exists (select 1 from dup_name d where d.name_key = l.name_key and d.batch_id = l.batch_id)
  ), rows as (
    select r.id, r.created_at, r.registration_no
      from public.registrants r join public.batches b on b.id = r.batch_id
     where r.event_id = v_event
       and (v_search is null or lower(app_private.full_name(r)) like '%' || v_search || '%'
            or lower(r.registration_no) like '%' || v_search || '%' or lower(r.email) like '%' || v_search || '%'
            or (length(coalesce(v_digits, '')) >= 4 and app_private.reg_digits(r.mobile) like '%' || v_digits || '%'))
       and (v_reg is null or r.registration_status = v_reg)
       and (v_pay is null or r.payment_status = v_pay)
       and (v_batch is null or b.year = v_batch)
       and (v_type is null or r.registration_type_id = v_type)
       and (not v_dups or r.id in (select id from flagged))
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(app_private.reg_row(pg.id) order by pg.created_at desc, pg.registration_no desc)
        from (select * from rows order by created_at desc, registration_no desc
              offset (v_page - 1) * v_size limit v_size) pg), '[]'::jsonb),
    'total', (select count(*) from rows),
    'page', v_page, 'pageSize', v_size,
    'counts', (select jsonb_build_object(
        'all', count(*) filter (where registration_status <> 'cancelled'),
        'pending', count(*) filter (where registration_status = 'pending'),
        'confirmed', count(*) filter (where registration_status = 'confirmed'),
        'cancelled', count(*) filter (where registration_status = 'cancelled'))
      from public.registrants where event_id = v_event),
    'duplicates', jsonb_build_object(
      'email', (select count(*) from dup_email),
      'mobile', (select count(*) from dup_mobile),
      'nameBatch', (select count(*) from dup_name)))
  into v_result;
  return v_result;
end $$;

create or replace function public.admin_registrant(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform app_private.require('registrants', 'view');
  return app_private.reg_detail(p_id);
end $$;

/** The event's registration types, for the add and edit forms. */
create or replace function public.admin_registration_types(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform app_private.require('registrants', 'view');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'fee', t.base_fee, 'maxGuests', t.max_guests, 'guestFee', t.guest_fee,
      'available', t.is_available) order by t.sort_order, t.name)
    from public.registration_types t where t.event_id = p_event_id), '[]'::jsonb);
end $$;

/** Adds a registrant at the office (no id) or edits one. Returns the record. */
create or replace function public.admin_save_registrant(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_event uuid := nullif(p ->> 'eventId', '')::uuid;
  v_first text := app_private.cms_text(p, 'firstName');
  v_last text := app_private.cms_text(p, 'lastName');
  v_email text := lower(app_private.cms_text(p, 'email'));
  v_year integer := nullif(p ->> 'batch', '')::integer;
  v_guests jsonb := coalesce(p -> 'guests', '[]'::jsonb);
  v_count integer;
  v_batch uuid;
  v_no integer;
  e public.events;
  t public.registration_types;
  r public.registrants;
  g jsonb;
begin
  if v_id is not null then
    select * into r from public.registrants where id = v_id for update;
    if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
    v_event := r.event_id;
  end if;
  select * into e from public.events where id = v_event;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;

  if v_first is null or v_last is null then perform app_private.fail(400, 'Enter the first and last name.'); end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform app_private.fail(400, 'Enter a valid email address.');
  end if;
  if v_year is null or v_year < 1900 or v_year > extract(year from e.event_date) then
    perform app_private.fail(400, 'Pick the batch year.');
  end if;
  select * into t from public.registration_types where id = nullif(p ->> 'typeId', '')::uuid and event_id = e.id;
  if t.id is null then perform app_private.fail(400, 'Pick a registration type.'); end if;
  v_count := case when v_id is null then jsonb_array_length(v_guests)
                  else (select count(*) from public.guests where registrant_id = v_id) end;
  if v_count > t.max_guests then
    perform app_private.fail(400, t.name || ' allows up to ' || t.max_guests || ' guests. Remove guests first or pick another type.');
  end if;

  insert into public.batches (year, label) values (v_year, 'Batch ' || v_year) on conflict (year) do nothing;
  select id into v_batch from public.batches where year = v_year;

  if v_id is null then
    -- Locks the event row so two desks adding at once don't take the same number.
    perform 1 from public.events where id = e.id for update;
    select coalesce(max(substring(registration_no from '(\d+)$')::integer), 0) + 1 into v_no
      from public.registrants where event_id = e.id;
    insert into public.registrants (
      event_id, registration_no, qr_token, batch_id, registration_type_id, first_name, middle_name, last_name, suffix,
      nickname, email, mobile, city, country, department, program_course, student_no, show_name_on_batch,
      shirt_size, meal, accessibility_needs, special_instructions, total_amount)
    values (
      e.id, 'SPCT-AH-' || to_char(e.event_date, 'YYYY') || '-' || lpad(v_no::text, 6, '0'),
      replace(gen_random_uuid()::text, '-', ''), v_batch, t.id, v_first, app_private.cms_text(p, 'middleName'), v_last,
      app_private.cms_text(p, 'suffix'), app_private.cms_text(p, 'nickname'), v_email, app_private.cms_text(p, 'mobile'),
      app_private.cms_text(p, 'city'), app_private.cms_text(p, 'country'), app_private.db_department(p ->> 'department'),
      app_private.cms_text(p, 'program'), app_private.cms_text(p, 'studentNo'),
      coalesce((p ->> 'showOnBatch')::boolean, false), app_private.cms_text(p, 'shirtSize'),
      app_private.reg_meal(p ->> 'meal'), app_private.cms_text(p, 'accessibility'), app_private.cms_text(p, 'instructions'), 0)
    returning * into r;
    for g in select * from jsonb_array_elements(v_guests) loop
      perform app_private.reg_insert_guest(r.id, g);
    end loop;
    if app_private.cms_text(p, 'note') is not null then
      insert into public.registrant_notes (registrant_id, staff_user_id, note)
      values (r.id, v_staff.id, app_private.cms_text(p, 'note'));
    end if;
  else
    update public.registrants set
      batch_id = v_batch, registration_type_id = t.id, first_name = v_first,
      middle_name = app_private.cms_text(p, 'middleName'), last_name = v_last, suffix = app_private.cms_text(p, 'suffix'),
      nickname = app_private.cms_text(p, 'nickname'), email = v_email, mobile = app_private.cms_text(p, 'mobile'),
      city = app_private.cms_text(p, 'city'), country = app_private.cms_text(p, 'country'),
      department = app_private.db_department(p ->> 'department'), program_course = app_private.cms_text(p, 'program'),
      student_no = app_private.cms_text(p, 'studentNo'), show_name_on_batch = coalesce((p ->> 'showOnBatch')::boolean, false),
      shirt_size = app_private.cms_text(p, 'shirtSize'), meal = app_private.reg_meal(p ->> 'meal'),
      accessibility_needs = app_private.cms_text(p, 'accessibility'),
      special_instructions = app_private.cms_text(p, 'instructions')
    where id = v_id returning * into r;
  end if;

  perform app_private.reg_reprice(r.id);
  perform app_private.audit(r.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'registrants', r.id, app_private.full_name(r) || ' · ' || r.registration_no,
                            case when v_id is null then 'Added by staff' end);
  return app_private.reg_detail(r.id);
end $$;

/** Confirms, cancels, or puts a cancelled registration back to pending. */
create or replace function public.admin_set_registration_status(p_id uuid, p_status text, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  r public.registrants;
begin
  if p_status not in ('pending', 'confirmed', 'cancelled') then
    perform app_private.fail(400, 'Choose confirmed, pending or cancelled.');
  end if;
  select * into r from public.registrants where id = p_id for update;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  if r.registration_status = p_status then return app_private.reg_detail(r.id); end if;
  if p_status = 'cancelled' and exists (select 1 from public.check_ins c where c.registrant_id = r.id) then
    perform app_private.fail(409, 'Already checked in, so this registration can''t be cancelled.');
  end if;

  -- Reinstating a paid registration brings it back confirmed, as paying would have.
  update public.registrants set registration_status = case
      when p_status = 'pending' and r.payment_status in ('verified', 'waived') then 'confirmed' else p_status end
   where id = r.id;
  perform app_private.audit(r.event_id, v_staff,
                            case p_status when 'confirmed' then 'confirmed' when 'cancelled' then 'cancelled' else 'reinstated' end,
                            'registrants', r.id, app_private.full_name(r) || ' · ' || r.registration_no,
                            nullif(trim(p_reason), ''));
  return app_private.reg_detail(r.id);
end $$;

create or replace function public.admin_delete_registrant(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  r public.registrants;
begin
  delete from public.registrants where id = p_id returning * into r;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  perform app_private.audit(r.event_id, v_staff, 'deleted', 'registrants', r.id,
                            app_private.full_name(r) || ' · ' || r.registration_no);
exception when foreign_key_violation then
  perform app_private.fail(409, 'This registrant won a raffle prize, so the record has to stay. Cancel the registration instead.');
end $$;

create or replace function public.admin_add_registrant_note(p_id uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  v_note text := nullif(trim(p_note), '');
  r public.registrants;
begin
  if v_note is null then perform app_private.fail(400, 'Write the note first.'); end if;
  select * into r from public.registrants where id = p_id;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  insert into public.registrant_notes (registrant_id, staff_user_id, note) values (r.id, v_staff.id, v_note);
  perform app_private.audit(r.event_id, v_staff, 'note_added', 'registrants', r.id,
                            app_private.full_name(r) || ' · ' || r.registration_no, v_note);
  return app_private.reg_detail(r.id);
end $$;

-- ---------------------------------------------------------------------
-- GUESTS
-- ---------------------------------------------------------------------

/** The Guests page: every guest of a live registration, with the event's guest figures. */
create or replace function public.admin_guest_rows(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_event uuid := nullif(p ->> 'eventId', '')::uuid;
  v_search text := lower(app_private.cms_text(p, 'search'));
  v_rel text := app_private.cms_text(p, 'relationship');
  v_meal text := app_private.cms_text(p, 'meal');
  v_batch integer := nullif(p ->> 'batch', '')::integer;
  v_page integer := greatest(coalesce((p ->> 'page')::integer, 1), 1);
  v_size integer := least(greatest(coalesce((p ->> 'pageSize')::integer, 10), 1), 200);
  v_result jsonb;
begin
  perform app_private.require('registrants', 'view');
  with everyone as (
    select g.id, g.registrant_id, g.full_name, g.relationship, g.meal, g.created_at,
           app_private.full_name(r) reg_name, r.registration_no, b.year batch,
           t.name type_name, t.max_guests, t.guest_fee
      from public.guests g
      join public.registrants r on r.id = g.registrant_id
      join public.batches b on b.id = r.batch_id
      join public.registration_types t on t.id = r.registration_type_id
     where r.event_id = v_event and r.registration_status <> 'cancelled'
  ), rows as (
    select * from everyone
     where (v_search is null or lower(full_name) like '%' || v_search || '%' or lower(reg_name) like '%' || v_search || '%'
            or lower(registration_no) like '%' || v_search || '%')
       and (v_rel is null or relationship = v_rel)
       and (v_meal is null or meal = v_meal)
       and (v_batch is null or batch = v_batch)
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(app_private.reg_guest(pg.id) || jsonb_build_object(
          'registrantName', pg.reg_name, 'referenceNo', pg.registration_no, 'batch', pg.batch)
        order by pg.reg_name, pg.registrant_id, pg.created_at)
      from (select * from rows order by reg_name, registrant_id, created_at
            offset (v_page - 1) * v_size limit v_size) pg), '[]'::jsonb),
    'total', (select count(*) from rows),
    'page', v_page, 'pageSize', v_size,
    'summary', jsonb_build_object(
      'guests', (select count(*) from everyone),
      'registrations', (select count(distinct registrant_id) from everyone),
      'vegetarian', (select count(*) from everyone where meal = 'vegetarian'),
      'noPork', (select count(*) from everyone where meal = 'no_pork'),
      'byType', coalesce((select jsonb_agg(jsonb_build_object('typeName', type_name, 'guests', n,
                                                              'maxGuests', max_guests, 'guestFee', guest_fee) order by n desc)
          from (select type_name, max_guests, guest_fee, count(*) n from everyone
                group by type_name, max_guests, guest_fee) x), '[]'::jsonb)))
  into v_result;
  return v_result;
end $$;

/** Adds a guest to a registration (no id) or edits one; the registration is repriced. */
create or replace function public.admin_save_guest(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_name text := app_private.cms_text(p, 'fullName');
  gg public.guests;
  r public.registrants;
  t public.registration_types;
begin
  if v_name is null then perform app_private.fail(400, 'Enter the guest''s name.'); end if;
  if v_id is not null then
    select * into gg from public.guests where id = v_id;
    if gg.id is null then perform app_private.fail(404, 'That guest no longer exists.'); end if;
    select * into r from public.registrants where id = gg.registrant_id for update;
  else
    select * into r from public.registrants where id = nullif(p ->> 'registrantId', '')::uuid for update;
    if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
    select * into t from public.registration_types where id = r.registration_type_id;
    if (select count(*) from public.guests where registrant_id = r.id) >= t.max_guests then
      perform app_private.fail(400, case when t.max_guests = 0
        then t.name || ' doesn''t include guests. Change the registration type first.'
        else t.name || ' allows up to ' || t.max_guests || ' guests.' end);
    end if;
  end if;

  if v_id is null then
    v_id := app_private.reg_insert_guest(r.id, p);
  else
    update public.guests set full_name = v_name, relationship = app_private.reg_relationship(p ->> 'relationship'),
      meal = coalesce(app_private.reg_meal(p ->> 'meal'), 'regular'), mobile = app_private.cms_text(p, 'mobile'),
      raffle_eligible = coalesce((p ->> 'raffleEligible')::boolean, true)
    where id = v_id;
  end if;

  perform app_private.reg_reprice(r.id);
  perform app_private.audit(r.event_id, v_staff, case when gg.id is null then 'guest_added' else 'guest_updated' end,
                            'registrants', r.id, app_private.full_name(r) || ' · ' || r.registration_no, v_name);
  return app_private.reg_guest(v_id);
end $$;

create or replace function public.admin_delete_guest(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('registrants', 'edit');
  gg public.guests;
  r public.registrants;
begin
  delete from public.guests where id = p_id returning * into gg;
  if gg.id is null then perform app_private.fail(404, 'That guest no longer exists.'); end if;
  select * into r from public.registrants where id = gg.registrant_id;
  perform app_private.reg_reprice(r.id);
  perform app_private.audit(r.event_id, v_staff, 'guest_removed', 'registrants', r.id,
                            app_private.full_name(r) || ' · ' || r.registration_no, gg.full_name);
exception when foreign_key_violation then
  perform app_private.fail(409, 'This guest won a raffle prize, so they have to stay on the registration.');
end $$;

-- ---------------------------------------------------------------------
-- BATCHES
-- ---------------------------------------------------------------------

/** Registrations per batch, most first, optionally for one department. */
create or replace function public.admin_batch_stats(p_event_id uuid, p_department text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_dept text := app_private.db_department(p_department);
begin
  perform app_private.require('registrants', 'view');
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('batch', year, 'registered', n, 'confirmed', c, 'guests', gs)
                                         order by n desc, year desc)
      from (select b.year, count(*) n, count(*) filter (where r.registration_status = 'confirmed') c,
                   coalesce(sum(gc.n), 0) gs
              from public.registrants r join public.batches b on b.id = r.batch_id
              left join lateral (select count(*) n from public.guests g where g.registrant_id = r.id) gc on true
             where r.event_id = p_event_id and r.registration_status <> 'cancelled'
               and (v_dept is null or r.department = v_dept)
             group by b.year) x), '[]'::jsonb),
    'activeBatches', (select count(*) from public.batches where is_active),
    'namesShown', (select count(*) from public.registrants r
                    where r.event_id = p_event_id and r.registration_status <> 'cancelled' and r.show_name_on_batch
                      and (v_dept is null or r.department = v_dept)));
end $$;

-- ---------------------------------------------------------------------
-- PAYMENTS
-- ---------------------------------------------------------------------

/** All payments: every submission and office record, newest first, with the event's counts. */
create or replace function public.admin_payment_rows(p jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_event uuid := nullif(p ->> 'eventId', '')::uuid;
  v_status text := app_private.cms_text(p, 'status');
  v_code text := app_private.db_method(p ->> 'method');
  v_search text := lower(app_private.cms_text(p, 'search'));
  v_page integer := greatest(coalesce((p ->> 'page')::integer, 1), 1);
  v_size integer := least(greatest(coalesce((p ->> 'pageSize')::integer, 10), 1), 200);
  v_result jsonb;
begin
  perform app_private.require('payments', 'view');
  with rows as (
    select pay.id, pay.submitted_at, pay.created_at
      from public.payments pay
      join public.registrants r on r.id = pay.registrant_id
      join public.payment_methods m on m.id = pay.payment_method_id
     where pay.event_id = v_event
       and (v_status is null or pay.status = v_status)
       and (v_code is null or m.code = v_code)
       and (v_search is null or lower(app_private.full_name(r)) like '%' || v_search || '%'
            or lower(r.registration_no) like '%' || v_search || '%'
            or lower(coalesce(pay.reference_no, '')) like '%' || v_search || '%')
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(app_private.reg_payment(pg.id) order by pg.submitted_at desc, pg.created_at desc)
      from (select * from rows order by submitted_at desc, created_at desc
            offset (v_page - 1) * v_size limit v_size) pg), '[]'::jsonb),
    'total', (select count(*) from rows),
    'page', v_page, 'pageSize', v_size,
    'counts', (select jsonb_build_object(
        'all', count(*),
        'pending_verification', count(*) filter (where status = 'pending_verification'),
        'verified', count(*) filter (where status = 'verified'),
        'rejected', count(*) filter (where status = 'rejected'),
        'refund_pending', count(*) filter (where status = 'refund_pending'),
        'refunded', count(*) filter (where status = 'refunded'))
      from public.payments where event_id = v_event))
  into v_result;
  return v_result;
end $$;

/**
 * Records a payment staff took themselves (cash at the office, or a transfer
 * they checked): saved as verified, so it confirms the registration. A report
 * still waiting for review is closed, since this payment settles it.
 */
create or replace function public.admin_record_payment(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('payments', 'edit');
  v_code text := app_private.db_method(p ->> 'method');
  v_amount numeric := nullif(p ->> 'amount', '')::numeric;
  v_reference text := app_private.cms_text(p, 'reference');
  v_method uuid;
  r public.registrants;
  pay public.payments;
begin
  select * into r from public.registrants where id = nullif(p ->> 'registrantId', '')::uuid for update;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  if r.registration_status = 'cancelled' then
    perform app_private.fail(409, 'This registration is cancelled. Reinstate it before recording a payment.');
  end if;
  if v_code is null then perform app_private.fail(400, 'Pick how they paid.'); end if;
  if coalesce(v_amount, 0) <= 0 then perform app_private.fail(400, 'Enter the amount received.'); end if;
  if v_code <> 'cash' and v_reference is null then perform app_private.fail(400, 'Enter the reference number.'); end if;
  -- An inactive method still counts: it may be off the public form but used at the desk.
  select id into v_method from public.payment_methods
   where event_id = r.event_id and code = v_code order by is_active desc limit 1;
  if v_method is null then
    perform app_private.fail(400, 'That payment method isn''t set up for this event. Add it under Settings · Registration.');
  end if;

  update public.payments set status = 'rejected', reviewed_by = v_staff.id, reviewed_at = now(),
         rejection_reason = 'Settled by a payment recorded at the office.'
   where registrant_id = r.id and status = 'pending_verification';

  insert into public.payments (event_id, registrant_id, payment_method_id, amount_expected, amount_paid, reference_no,
                               paid_on, status, logged_by, reviewed_by, reviewed_at)
  values (r.event_id, r.id, v_method, r.total_amount, v_amount, v_reference,
          coalesce(nullif(p ->> 'paidOn', '')::date, current_date), 'verified', v_staff.id, v_staff.id, now())
  returning * into pay;

  perform app_private.audit(r.event_id, v_staff, 'recorded_payment', 'payments', pay.id,
                            app_private.full_name(r) || ' · ' || app_private.peso(v_amount), app_private.cms_text(p, 'note'));
  return app_private.reg_detail(r.id);
end $$;

/** Waives the fee: the registration is confirmed with nothing to pay. */
create or replace function public.admin_waive_payment(p_registrant_id uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('payments', 'edit');
  v_reason text := nullif(trim(p_reason), '');
  r public.registrants;
begin
  if v_reason is null then perform app_private.fail(400, 'Say why the fee is waived; it goes in the audit log.'); end if;
  select * into r from public.registrants where id = p_registrant_id for update;
  if r.id is null then perform app_private.fail(404, 'That registrant no longer exists.'); end if;
  if r.registration_status = 'cancelled' then
    perform app_private.fail(409, 'This registration is cancelled. Reinstate it first.');
  end if;
  if r.payment_status in ('verified', 'waived') then
    perform app_private.fail(409, 'Already settled: the payment is ' || replace(r.payment_status, '_', ' ') || '.');
  end if;

  -- Close any waiting report first: the payments trigger sets the
  -- registrant's status from it, and the waiver must be the last word.
  update public.payments set status = 'rejected', reviewed_by = v_staff.id, reviewed_at = now(),
         rejection_reason = 'Fee waived by staff.'
   where registrant_id = r.id and status = 'pending_verification';
  update public.registrants set payment_status = 'waived',
         registration_status = case when registration_status = 'pending' then 'confirmed' else registration_status end
   where id = r.id;

  perform app_private.audit(r.event_id, v_staff, 'waived_payment', 'registrants', r.id,
                            app_private.full_name(r) || ' · ' || r.registration_no, v_reason);
  return app_private.reg_detail(r.id);
end $$;

/** Marks a verified payment as owed back, or (p_completed) a refund as paid out. */
create or replace function public.admin_refund_payment(p_payment_id uuid, p_completed boolean, p_reason text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('payments', 'edit');
  pay public.payments;
  r public.registrants;
begin
  select * into pay from public.payments where id = p_payment_id for update;
  if pay.id is null then perform app_private.fail(404, 'That payment no longer exists.'); end if;
  if p_completed and pay.status not in ('verified', 'refund_pending') then
    perform app_private.fail(409, 'Only a verified payment or a pending refund can be marked refunded.');
  end if;
  if not p_completed and pay.status <> 'verified' then
    perform app_private.fail(409, 'Only a verified payment can be refunded.');
  end if;

  update public.payments set status = case when p_completed then 'refunded' else 'refund_pending' end where id = pay.id;
  select * into r from public.registrants where id = pay.registrant_id;
  perform app_private.audit(pay.event_id, v_staff, case when p_completed then 'refunded' else 'refund_pending' end,
                            'payments', pay.id, app_private.full_name(r) || ' · ' || app_private.peso(pay.amount_paid),
                            nullif(trim(p_reason), ''));
  return app_private.reg_detail(pay.registrant_id);
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_registrant_rows(jsonb)', 'public.admin_registrant(uuid)', 'public.admin_registration_types(uuid)',
    'public.admin_save_registrant(jsonb)', 'public.admin_set_registration_status(uuid, text, text)',
    'public.admin_delete_registrant(uuid)', 'public.admin_add_registrant_note(uuid, text)',
    'public.admin_guest_rows(jsonb)', 'public.admin_save_guest(jsonb)', 'public.admin_delete_guest(uuid)',
    'public.admin_batch_stats(uuid, text)',
    'public.admin_payment_rows(jsonb)', 'public.admin_record_payment(jsonb)',
    'public.admin_waive_payment(uuid, text)', 'public.admin_refund_payment(uuid, boolean, text)'] loop
    execute format('revoke all on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on function %s from anon', f); end if;
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
