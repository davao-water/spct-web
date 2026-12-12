-- =====================================================================
-- 06 · PUBLIC ANNOUNCEMENTS
-- The Announcements page and each announcement's own page. Run once in
-- Supabase → SQL Editor, after 05_frontend_api.sql. Safe to run again.
--
-- Adds:
--   public_announcements()          — the list, newest first, with categories
--   public_announcement(p_slug)     — one announcement, its body, two more
-- Both show only what the home page's Latest news shows: published (or
-- scheduled) announcements whose publish time has passed.
--
-- Also brings the SAMPLE announcements from 02_seed_data.sql up to date:
-- they were dated October–December 2027, so none of them showed yet.
-- Only the sample rows (ids 23000000-…) are touched, and only while they
-- still hold the seeded values.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

/** What the public may see: published, or scheduled and its time has come. */
create or replace function app_private.announcement_is_public(a public.announcements) returns boolean
language sql stable as $$
  select a.status in ('published', 'scheduled') and a.publish_at is not null and a.publish_at <= now()
$$;

/** An announcement as a card shows it (no body). */
create or replace function app_private.announcement_card(a public.announcements) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', a.id,
    'slug', a.slug,
    'category', coalesce(
      (select jsonb_build_object('slug', c.slug, 'name', c.name) from public.announcement_categories c where c.id = a.category_id),
      jsonb_build_object('slug', 'general', 'name', 'General')),
    'title', a.title,
    'summary', coalesce(a.summary, ''),
    'publishedAt', app_private.iso(a.publish_at),
    'coverUrl', a.cover_image_url)
$$;

-- ---------------------------------------------------------------------
-- PUBLIC SITE FUNCTIONS (anyone)
-- ---------------------------------------------------------------------

/** The Announcements page: every public announcement, newest first, and the categories. */
create or replace function public.public_announcements() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name) order by c.sort_order, c.name)
        from public.announcement_categories c), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(app_private.announcement_card(a) order by a.publish_at desc)
        from public.announcements a
        where a.event_id = e.id and app_private.announcement_is_public(a)), '[]'::jsonb)
  );
end $$;

/** One announcement by its slug, with the two latest others for "Keep reading". */
create or replace function public.public_announcement(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  e public.events := app_private.public_event();
  a public.announcements;
begin
  if e.id is null then perform app_private.fail(404, 'No event is published yet.'); end if;
  select x.* into a from public.announcements x
  where x.event_id = e.id and x.slug = p_slug and app_private.announcement_is_public(x);
  if a.id is null then perform app_private.fail(404, 'That announcement isn’t published.'); end if;

  return app_private.announcement_card(a) || jsonb_build_object(
    'body', coalesce(a.body, ''),
    'more', coalesce((select jsonb_agg(m.card order by m.at desc) from (
        select app_private.announcement_card(x) card, x.publish_at at
        from public.announcements x
        where x.event_id = e.id and x.id <> a.id and app_private.announcement_is_public(x)
        order by x.publish_at desc limit 2) m), '[]'::jsonb)
  );
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.public_announcements()', 'public.public_announcement(text)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- SAMPLE ANNOUNCEMENTS
-- ---------------------------------------------------------------------

-- Published a year earlier (October–November 2026), so they are live now.
update public.announcements set
  publish_at = publish_at - interval '1 year',
  created_at = created_at - interval '1 year',
  updated_at = updated_at - interval '1 year'
where id in ('23000000-0000-4000-8000-000000000001', '23000000-0000-4000-8000-000000000002',
             '23000000-0000-4000-8000-000000000003', '23000000-0000-4000-8000-000000000004',
             '23000000-0000-4000-8000-000000000005', '23000000-0000-4000-8000-000000000006')
  and publish_at >= '2027-10-01' and publish_at < '2027-12-01';

-- The payment post in the design's pieces: a link to My Registration and the cash note as a callout.
update public.announcements set body = 'Every payment is checked by hand. Early proof means your QR pass works on the first scan.

## How to send it
1. Open [My registration](/spct/alumni/my-registration).
2. Add your reference number and payment date.
3. Upload a clear photo of the receipt.

> **Paid by cash?** The alumni office logs it for you. Nothing to upload.'
where id = '23000000-0000-4000-8000-000000000001'
  and body like 'Every payment is checked by hand.%' and body not like '%> **Paid by cash?**%';

-- The samples name the seeded event's dates (11 December, payment by 30 Nov).
-- Where the event has since moved, say its own dates instead.
do $$
declare
  ev public.events;
  day_label text;
  deadline_label text;
begin
  select * into ev from public.events where id = '10000000-0000-4000-8000-000000000001';
  if ev.id is null or ev.event_date = date '2027-12-11' then return; end if;

  day_label := to_char(ev.event_date, 'FMDD FMMonth');            -- "16 May"
  deadline_label := to_char(ev.payment_deadline, 'FMDD Mon');     -- "30 Apr"

  if deadline_label is not null then
    update public.announcements set summary = replace(summary, 'before 30 Nov', 'before ' || deadline_label)
    where id = '23000000-0000-4000-8000-000000000001' and summary like '%before 30 Nov%';
  end if;

  update public.announcements set body = replace(body, '11 December', day_label)
  where id = '23000000-0000-4000-8000-000000000003' and body like '%11 December%';

  update public.announcements set
    title = replace(title, '11 December', day_label),
    slug = 'parking-plan-for-' || lower(replace(day_label, ' ', '-'))
  where id = '23000000-0000-4000-8000-000000000005' and slug = 'parking-plan-for-11-december';

  -- The post-event raffle post: two days after the event, 9 AM Manila time.
  update public.announcements set
    publish_at = ((ev.event_date + 2) + time '09:00') at time zone 'Asia/Manila'
  where id = '23000000-0000-4000-8000-000000000007' and publish_at = '2027-12-13 09:00:00+08';
end $$;

commit;

-- Make the API see the new functions now, not after its next schema refresh.
notify pgrst, 'reload schema';
