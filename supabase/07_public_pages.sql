-- =====================================================================
-- 07 · PUBLIC INFO PAGES
-- The Program, Batches, Sponsors and FAQs pages. Run once in Supabase →
-- SQL Editor, after 06_public_announcements.sql. Safe to run again.
--
-- Adds:
--   public_program()        — the event-day timeline with each item's status
--   public_batch_ranking()  — registrations and confirmed payments per batch
--   public_sponsors()       — visible sponsors by tier
--   public_faqs()           — published questions by topic
-- All four read the published event, like public_site().
--
-- Also fills in the SAMPLE program from 02_seed_data.sql: its items had no
-- details, and were marked done / happening now months before the event.
-- Only the sample rows (ids 24000000-…) are touched, and only while they
-- still hold the seeded values.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- FUNCTIONS
-- ---------------------------------------------------------------------

/** The Program page: every item, cancelled ones too (the page strikes them out). */
create or replace function public.public_program() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;

  return jsonb_build_object(
    'startsAt', app_private.starts_at(e.event_date, e.start_time),
    'venue', coalesce(e.venue_name, ''),
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'time', to_char(p.start_time, 'FMHH12:MI AM'),
        'title', p.title,
        'place', coalesce(p.location, ''),
        'status', case p.status when 'happening_now' then 'now' when 'completed' then 'done' else p.status end,
        'description', nullif(trim(p.description), ''),
        'speaker', nullif(trim(p.speaker), ''))
        order by p.sort_order, p.start_time)
      from public.program_items p where p.event_id = e.id), '[]'::jsonb)
  );
end $$;

/**
 * The Batches page: registrations per batch, most first. Confirmed means the
 * payment is verified or waived. Counts only; no names leave the database.
 */
create or replace function public.public_batch_ranking() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
  v jsonb;
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;

  with counts as (
    select b.year,
           count(*)::int as registered,
           (count(*) filter (where r.payment_status in ('verified', 'waived')))::int as confirmed
    from public.registrants r join public.batches b on b.id = r.batch_id
    where r.event_id = e.id and r.registration_status <> 'cancelled'
    group by b.year
  )
  select jsonb_build_object(
    'registered', coalesce(sum(registered), 0)::int,
    'batches', coalesce(jsonb_agg(jsonb_build_object(
        'batch', year, 'registered', registered, 'confirmed', confirmed)
        order by registered desc, year desc), '[]'::jsonb))
  into v from counts;

  return v;
end $$;

/** The Sponsors page: tiers in order, each with its visible sponsors; empty tiers left out. */
create or replace function public.public_sponsors() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;

  return coalesce((select jsonb_agg(jsonb_build_object('name', st.name, 'sponsors', x.list) order by st.sort_order)
    from public.sponsor_tiers st
    cross join lateral (
      select jsonb_agg(jsonb_build_object(
          'id', sp.id, 'name', sp.name,
          'description', nullif(trim(sp.description), ''),
          'logoUrl', sp.logo_url,
          'websiteUrl', nullif(trim(sp.website_url), ''),
          'facebookUrl', nullif(trim(sp.facebook_url), ''))
          order by sp.sort_order, sp.name) as list
      from public.sponsors sp where sp.tier_id = st.id and sp.is_visible) x
    where st.event_id = e.id and x.list is not null), '[]'::jsonb);
end $$;

/** The FAQs page: topics in order, each with its published questions; empty topics left out. */
create or replace function public.public_faqs() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;

  return coalesce((select jsonb_agg(jsonb_build_object('name', t.name, 'items', x.list) order by t.sort_order)
    from public.faq_topics t
    cross join lateral (
      select jsonb_agg(jsonb_build_object('id', f.id, 'question', f.question, 'answer', f.answer)
          order by f.sort_order) as list
      from public.faqs f where f.topic_id = t.id and f.is_published) x
    where t.event_id = e.id and x.list is not null), '[]'::jsonb);
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.public_program()', 'public.public_batch_ranking()', 'public.public_sponsors()', 'public.public_faqs()'
  ] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- SAMPLE PROGRAM
-- ---------------------------------------------------------------------

-- The seed caught the evening mid-way. Until the event, every item is still to
-- come. (This runs first: the update below moves updated_at, which it checks.)
update public.program_items p set status = 'upcoming'
from public.events e
where e.id = p.event_id
  and p.id::text like '24000000-0000-4000-8000-%'
  and p.updated_at = '2027-12-11 17:00:00+08'
  and p.status <> 'upcoming'
  and e.event_date > current_date;

-- Each sample item's details, as the design shows them.
update public.program_items p set description = v.description
from (values
  ('24000000-0000-4000-8000-000000000001'::uuid, 'Show your QR pass at the gym main entrance.'),
  ('24000000-0000-4000-8000-000000000002'::uuid, 'Invocation, national anthem and welcome remarks.'),
  ('24000000-0000-4000-8000-000000000003'::uuid, 'Dinner is served at your batch table.'),
  ('24000000-0000-4000-8000-000000000004'::uuid, 'Honoring milestone batches and outstanding alumni.'),
  ('24000000-0000-4000-8000-000000000005'::uuid, 'A walk around campus for batch photos.'),
  ('24000000-0000-4000-8000-000000000006'::uuid, 'Live performances by alumni bands.'),
  ('24000000-0000-4000-8000-000000000007'::uuid, 'Door prizes for checked-in alumni.')
) as v(id, description)
where p.id = v.id and p.description is null;

commit;

-- Make the API see the new functions now, not after its next schema refresh.
notify pgrst, 'reload schema';
