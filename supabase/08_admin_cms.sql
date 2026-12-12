-- =====================================================================
-- 08 · STAFF CMS
-- What the staff app's CMS screens call: Homepage, Announcements, Program,
-- Sponsors, FAQs and Gallery. Run once in Supabase → SQL Editor, after
-- 07_public_pages.sql. Safe to run again.
--
-- Every function checks the Roles matrix's "content" module: view to read,
-- edit to change. Every change is written to the audit log.
--
-- Publishing the homepage also copies its theme title, slogan and state
-- onto the event, which is where public_site() reads them.
--
-- Stored images are "bucket/file" paths (the app uploads to the public
-- announcements, sponsors and gallery buckets from 05); the app turns them
-- into URLs.
-- =====================================================================
begin;

-- ---------------------------------------------------------------------
-- HELPERS
-- ---------------------------------------------------------------------

create or replace function app_private.audit(
  p_event_id uuid, p_staff public.staff_users, p_action text, p_record_type text, p_record_id uuid,
  p_label text, p_details text default null) returns void
language sql as $$
  insert into public.audit_logs (event_id, staff_user_id, action, record_type, record_id, record_label, details)
  values (p_event_id, p_staff.id, p_action, p_record_type, p_record_id, p_label, p_details)
$$;

/** A stored image as the app reads it: the path, and nothing when empty. */
create or replace function app_private.cms_image(p_path text) returns jsonb
language sql immutable as $$
  select case when nullif(trim(p_path), '') is null then null
              else jsonb_build_object('path', p_path, 'url', p_path) end
$$;

create or replace function app_private.cms_text(p jsonb, p_key text) returns text
language sql immutable as $$ select nullif(trim(p ->> p_key), '') $$;

create or replace function app_private.slugify(p text) returns text
language sql immutable as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g')), ''), 'announcement')
$$;

create or replace function app_private.cms_announcement(a public.announcements) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', a.id, 'slug', a.slug, 'title', a.title, 'summary', coalesce(a.summary, ''), 'body', coalesce(a.body, ''),
    'categoryId', a.category_id,
    -- Scheduled is "published, not yet": once its time comes it is published.
    'status', case when a.status = 'scheduled' and a.publish_at <= now() then 'published' else a.status end,
    'publishAt', app_private.iso(a.publish_at),
    'authorName', (select full_name from public.staff_users where id = a.author_id),
    'cover', app_private.cms_image(a.cover_image_url),
    'updatedAt', app_private.iso(a.updated_at))
$$;

create or replace function app_private.cms_program_item(p public.program_items) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', p.id, 'startTime', to_char(p.start_time, 'HH24:MI'), 'endTime', to_char(p.end_time, 'HH24:MI'),
    'title', p.title, 'location', p.location, 'speaker', p.speaker, 'description', p.description, 'status', p.status)
$$;

create or replace function app_private.cms_sponsor(s public.sponsors) returns jsonb
language sql stable as $$
  select jsonb_build_object(
    'id', s.id, 'tierId', s.tier_id, 'name', s.name, 'description', s.description,
    'logo', app_private.cms_image(s.logo_url), 'websiteUrl', s.website_url, 'facebookUrl', s.facebook_url,
    'isVisible', s.is_visible)
$$;

create or replace function app_private.cms_faq(f public.faqs) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', f.id, 'topicId', f.topic_id, 'question', f.question, 'answer', f.answer,
                            'isPublished', f.is_published)
$$;

/** The seven homepage sections, in order, with what feeds each. */
create or replace function app_private.homepage_section_defaults()
returns table (section_key text, label text, source_note text, sort_order integer)
language sql immutable as $$
  values
    ('countdown_stats', 'Countdown and stats', 'Counts update automatically from registrations', 1),
    ('top_batches', 'Top batches', 'From Batches', 2),
    ('program', 'Program', 'From Program', 3),
    ('highlights', 'The night', 'Highlights', 4),
    ('latest_news', 'Latest news', 'Latest 3 published announcements', 5),
    ('sponsors', 'Sponsors', 'Logos from Sponsors', 6),
    ('closing_banner', 'Closing banner', 'Register now call to action', 7)
$$;

-- ---------------------------------------------------------------------
-- ANNOUNCEMENTS
-- ---------------------------------------------------------------------

create or replace function public.admin_cms_announcements(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'view');
begin
  return jsonb_build_object(
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
                             order by c.sort_order) from public.announcement_categories c), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(app_private.cms_announcement(a)
                        order by coalesce(a.publish_at, a.updated_at) desc)
                       from public.announcements a where a.event_id = p_event_id), '[]'::jsonb));
end $$;

create or replace function public.admin_cms_announcement(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'view');
  a public.announcements;
begin
  select * into a from public.announcements where id = p_id;
  if a.id is null then perform app_private.fail(404, 'That announcement no longer exists.'); end if;
  return app_private.cms_announcement(a);
end $$;

/**
 * Creates (no id) or updates an announcement. "published" with a later
 * publishAt is stored as scheduled; published with no date goes out now.
 */
create or replace function public.admin_save_announcement(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_event uuid := (p ->> 'eventId')::uuid;
  v_title text := app_private.cms_text(p, 'title');
  v_status text := p ->> 'status';
  v_at timestamptz := nullif(p ->> 'publishAt', '')::timestamptz;
  v_slug text;
  n integer := 1;
  a public.announcements;
begin
  if v_title is null then perform app_private.fail(400, 'Give the announcement a title.'); end if;
  if v_status not in ('draft', 'published', 'archived') then perform app_private.fail(400, 'Choose draft, published or archived.'); end if;
  if v_status = 'published' then
    v_at := coalesce(v_at, now());
    if v_at > now() then v_status := 'scheduled'; end if;
  end if;

  if v_id is null then
    v_slug := app_private.slugify(v_title);
    while exists (select 1 from public.announcements where event_id = v_event and slug = v_slug) loop
      n := n + 1;
      v_slug := app_private.slugify(v_title) || '-' || n;
    end loop;
    insert into public.announcements (event_id, category_id, title, slug, summary, body, cover_image_url, status, publish_at, author_id)
    values (v_event, nullif(p ->> 'categoryId', '')::uuid, v_title, v_slug, app_private.cms_text(p, 'summary'), p ->> 'body',
            app_private.cms_text(p, 'coverPath'), v_status, v_at, v_staff.id)
    returning * into a;
  else
    update public.announcements set
      category_id = nullif(p ->> 'categoryId', '')::uuid, title = v_title, summary = app_private.cms_text(p, 'summary'),
      body = p ->> 'body', cover_image_url = app_private.cms_text(p, 'coverPath'), status = v_status, publish_at = v_at,
      updated_at = now()
    where id = v_id returning * into a;
    if a.id is null then perform app_private.fail(404, 'That announcement no longer exists.'); end if;
  end if;

  perform app_private.audit(a.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'announcements', a.id, a.title, a.status);
  return app_private.cms_announcement(a);
end $$;

create or replace function public.admin_delete_announcement(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  a public.announcements;
begin
  delete from public.announcements where id = p_id returning * into a;
  if a.id is null then perform app_private.fail(404, 'That announcement no longer exists.'); end if;
  perform app_private.audit(a.event_id, v_staff, 'deleted', 'announcements', a.id, a.title);
end $$;

-- ---------------------------------------------------------------------
-- PROGRAM
-- ---------------------------------------------------------------------

create or replace function public.admin_cms_program(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'view');
begin
  return coalesce((select jsonb_agg(app_private.cms_program_item(p) order by p.start_time, p.sort_order)
                   from public.program_items p where p.event_id = p_event_id), '[]'::jsonb);
end $$;

/** Keeps the public order (sort_order) the same as the times. */
create or replace function app_private.renumber_program(p_event_id uuid) returns void
language sql as $$
  update public.program_items p set sort_order = x.n
  from (select id, row_number() over (order by start_time, sort_order, title) n
        from public.program_items where event_id = p_event_id) x
  where p.id = x.id and p.sort_order is distinct from x.n
$$;

create or replace function public.admin_save_program_item(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_title text := app_private.cms_text(p, 'title');
  v_status text := coalesce(p ->> 'status', 'upcoming');
  r public.program_items;
begin
  if v_title is null then perform app_private.fail(400, 'Give the item a title.'); end if;
  if app_private.cms_text(p, 'startTime') is null then perform app_private.fail(400, 'Give the item a start time.'); end if;
  if v_status not in ('upcoming', 'happening_now', 'completed', 'cancelled') then
    perform app_private.fail(400, 'That status isn''t one of the four.');
  end if;

  if v_id is null then
    insert into public.program_items (event_id, start_time, end_time, title, location, speaker, description, status)
    values ((p ->> 'eventId')::uuid, (p ->> 'startTime')::time, app_private.cms_text(p, 'endTime')::time, v_title,
            app_private.cms_text(p, 'location'), app_private.cms_text(p, 'speaker'), app_private.cms_text(p, 'description'), v_status)
    returning * into r;
  else
    update public.program_items set
      start_time = (p ->> 'startTime')::time, end_time = app_private.cms_text(p, 'endTime')::time, title = v_title,
      location = app_private.cms_text(p, 'location'), speaker = app_private.cms_text(p, 'speaker'),
      description = app_private.cms_text(p, 'description'), status = v_status, updated_at = now()
    where id = v_id returning * into r;
    if r.id is null then perform app_private.fail(404, 'That program item no longer exists.'); end if;
  end if;

  perform app_private.renumber_program(r.event_id);
  perform app_private.audit(r.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'program_items', r.id, r.title);
  return app_private.cms_program_item(r);
end $$;

/** The live switch on event day: Happening now, Completed or Cancelled. */
create or replace function public.admin_set_program_status(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  r public.program_items;
begin
  if p_status not in ('upcoming', 'happening_now', 'completed', 'cancelled') then
    perform app_private.fail(400, 'That status isn''t one of the four.');
  end if;
  update public.program_items set status = p_status, updated_at = now() where id = p_id returning * into r;
  if r.id is null then perform app_private.fail(404, 'That program item no longer exists.'); end if;
  perform app_private.audit(r.event_id, v_staff, 'updated', 'program_items', r.id, r.title, 'status: ' || p_status);
end $$;

create or replace function public.admin_delete_program_item(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  r public.program_items;
begin
  delete from public.program_items where id = p_id returning * into r;
  if r.id is null then perform app_private.fail(404, 'That program item no longer exists.'); end if;
  perform app_private.audit(r.event_id, v_staff, 'deleted', 'program_items', r.id, r.title);
end $$;

-- ---------------------------------------------------------------------
-- SPONSORS
-- ---------------------------------------------------------------------

create or replace function public.admin_cms_sponsors(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'view');
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name,
      'sponsors', coalesce((select jsonb_agg(app_private.cms_sponsor(s) order by s.sort_order, s.name)
                            from public.sponsors s where s.tier_id = t.id), '[]'::jsonb))
    order by t.sort_order, t.name)
    from public.sponsor_tiers t where t.event_id = p_event_id), '[]'::jsonb);
end $$;

create or replace function public.admin_save_sponsor(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_name text := app_private.cms_text(p, 'name');
  v_tier public.sponsor_tiers;
  s public.sponsors;
begin
  if v_name is null then perform app_private.fail(400, 'Give the sponsor a name.'); end if;
  select * into v_tier from public.sponsor_tiers where id = nullif(p ->> 'tierId', '')::uuid;
  if v_tier.id is null then perform app_private.fail(404, 'That tier no longer exists.'); end if;

  if v_id is null then
    insert into public.sponsors (event_id, tier_id, name, description, logo_url, website_url, facebook_url, is_visible, sort_order)
    values (v_tier.event_id, v_tier.id, v_name, app_private.cms_text(p, 'description'), app_private.cms_text(p, 'logoPath'),
            app_private.cms_text(p, 'websiteUrl'), app_private.cms_text(p, 'facebookUrl'), coalesce((p ->> 'isVisible')::boolean, true),
            (select coalesce(max(sort_order), 0) + 1 from public.sponsors where tier_id = v_tier.id))
    returning * into s;
  else
    update public.sponsors set
      tier_id = v_tier.id, name = v_name, description = app_private.cms_text(p, 'description'),
      logo_url = app_private.cms_text(p, 'logoPath'), website_url = app_private.cms_text(p, 'websiteUrl'),
      facebook_url = app_private.cms_text(p, 'facebookUrl'), is_visible = coalesce((p ->> 'isVisible')::boolean, true)
    where id = v_id returning * into s;
    if s.id is null then perform app_private.fail(404, 'That sponsor no longer exists.'); end if;
  end if;

  perform app_private.audit(s.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'sponsors', s.id, s.name, v_tier.name);
  return app_private.cms_sponsor(s);
end $$;

create or replace function public.admin_delete_sponsor(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  s public.sponsors;
begin
  delete from public.sponsors where id = p_id returning * into s;
  if s.id is null then perform app_private.fail(404, 'That sponsor no longer exists.'); end if;
  perform app_private.audit(s.event_id, v_staff, 'deleted', 'sponsors', s.id, s.name);
end $$;

create or replace function public.admin_save_sponsor_tier(p_event_id uuid, p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_name text := nullif(trim(p_name), '');
  t public.sponsor_tiers;
begin
  if v_name is null then perform app_private.fail(400, 'Give the tier a name.'); end if;
  if exists (select 1 from public.sponsor_tiers where event_id = p_event_id and lower(name) = lower(v_name)
             and id is distinct from p_id) then
    perform app_private.fail(409, 'There is already a tier with that name.');
  end if;
  if p_id is null then
    insert into public.sponsor_tiers (event_id, name, sort_order)
    values (p_event_id, v_name, (select coalesce(max(sort_order), 0) + 1 from public.sponsor_tiers where event_id = p_event_id))
    returning * into t;
  else
    update public.sponsor_tiers set name = v_name where id = p_id returning * into t;
    if t.id is null then perform app_private.fail(404, 'That tier no longer exists.'); end if;
  end if;
  perform app_private.audit(t.event_id, v_staff, case when p_id is null then 'created' else 'updated' end,
                            'sponsor_tiers', t.id, t.name);
end $$;

/** Swaps a tier with its neighbour; the top tier shows biggest on the public page. */
create or replace function public.admin_move_sponsor_tier(p_id uuid, p_direction text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  t public.sponsor_tiers;
  o public.sponsor_tiers;
begin
  select * into t from public.sponsor_tiers where id = p_id;
  if t.id is null then perform app_private.fail(404, 'That tier no longer exists.'); end if;
  -- Number the tiers 1, 2, 3… first, so equal sort orders can still swap.
  update public.sponsor_tiers x set sort_order = y.n
  from (select id, row_number() over (order by sort_order, name) n from public.sponsor_tiers where event_id = t.event_id) y
  where x.id = y.id;
  select * into t from public.sponsor_tiers where id = p_id;
  select * into o from public.sponsor_tiers
  where event_id = t.event_id and sort_order = t.sort_order + case p_direction when 'up' then -1 else 1 end;
  if o.id is null then return; end if;
  update public.sponsor_tiers set sort_order = o.sort_order where id = t.id;
  update public.sponsor_tiers set sort_order = t.sort_order where id = o.id;
  perform app_private.audit(t.event_id, v_staff, 'updated', 'sponsor_tiers', t.id, t.name, 'moved ' || p_direction);
end $$;

create or replace function public.admin_delete_sponsor_tier(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  t public.sponsor_tiers;
begin
  if exists (select 1 from public.sponsors where tier_id = p_id) then
    perform app_private.fail(409, 'Move or remove this tier’s sponsors first.');
  end if;
  delete from public.sponsor_tiers where id = p_id returning * into t;
  if t.id is null then perform app_private.fail(404, 'That tier no longer exists.'); end if;
  perform app_private.audit(t.event_id, v_staff, 'deleted', 'sponsor_tiers', t.id, t.name);
end $$;

-- ---------------------------------------------------------------------
-- FAQS
-- ---------------------------------------------------------------------

create or replace function public.admin_cms_faqs(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'view');
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name,
      'items', coalesce((select jsonb_agg(app_private.cms_faq(f) order by f.sort_order)
                         from public.faqs f where f.topic_id = t.id), '[]'::jsonb))
    order by t.sort_order, t.name)
    from public.faq_topics t where t.event_id = p_event_id), '[]'::jsonb);
end $$;

create or replace function public.admin_save_faq(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_question text := app_private.cms_text(p, 'question');
  v_answer text := app_private.cms_text(p, 'answer');
  v_topic public.faq_topics;
  f public.faqs;
begin
  if v_question is null or v_answer is null then perform app_private.fail(400, 'Write the question and its answer.'); end if;
  select * into v_topic from public.faq_topics where id = nullif(p ->> 'topicId', '')::uuid;
  if v_topic.id is null then perform app_private.fail(404, 'That topic no longer exists.'); end if;

  if v_id is null then
    insert into public.faqs (event_id, topic_id, question, answer, is_published, sort_order)
    values (v_topic.event_id, v_topic.id, v_question, v_answer, coalesce((p ->> 'isPublished')::boolean, true),
            (select coalesce(max(sort_order), 0) + 1 from public.faqs where topic_id = v_topic.id))
    returning * into f;
  else
    update public.faqs set topic_id = v_topic.id, question = v_question, answer = v_answer,
      is_published = coalesce((p ->> 'isPublished')::boolean, true)
    where id = v_id returning * into f;
    if f.id is null then perform app_private.fail(404, 'That question no longer exists.'); end if;
  end if;

  perform app_private.audit(f.event_id, v_staff, case when v_id is null then 'created' else 'updated' end,
                            'faqs', f.id, f.question, v_topic.name);
  return app_private.cms_faq(f);
end $$;

create or replace function public.admin_delete_faq(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  f public.faqs;
begin
  delete from public.faqs where id = p_id returning * into f;
  if f.id is null then perform app_private.fail(404, 'That question no longer exists.'); end if;
  perform app_private.audit(f.event_id, v_staff, 'deleted', 'faqs', f.id, f.question);
end $$;

/** Creates (no id) or renames a topic; returns its id. */
create or replace function public.admin_save_faq_topic(p_event_id uuid, p_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_name text := nullif(trim(p_name), '');
  t public.faq_topics;
begin
  if v_name is null then perform app_private.fail(400, 'Give the topic a name.'); end if;
  if exists (select 1 from public.faq_topics where event_id = p_event_id and lower(name) = lower(v_name)
             and id is distinct from p_id) then
    perform app_private.fail(409, 'There is already a topic with that name.');
  end if;
  if p_id is null then
    insert into public.faq_topics (event_id, name, sort_order)
    values (p_event_id, v_name, (select coalesce(max(sort_order), 0) + 1 from public.faq_topics where event_id = p_event_id))
    returning * into t;
  else
    update public.faq_topics set name = v_name where id = p_id returning * into t;
    if t.id is null then perform app_private.fail(404, 'That topic no longer exists.'); end if;
  end if;
  perform app_private.audit(t.event_id, v_staff, case when p_id is null then 'created' else 'updated' end,
                            'faq_topics', t.id, t.name);
  return t.id;
end $$;

create or replace function public.admin_delete_faq_topic(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  t public.faq_topics;
begin
  if exists (select 1 from public.faqs where topic_id = p_id) then
    perform app_private.fail(409, 'Move or remove this topic’s questions first.');
  end if;
  delete from public.faq_topics where id = p_id returning * into t;
  if t.id is null then perform app_private.fail(404, 'That topic no longer exists.'); end if;
  perform app_private.audit(t.event_id, v_staff, 'deleted', 'faq_topics', t.id, t.name);
end $$;

-- ---------------------------------------------------------------------
-- HOMEPAGE
-- ---------------------------------------------------------------------

create or replace function public.admin_cms_homepage(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'view');
  e public.events;
  h public.homepage_settings;
begin
  select * into e from public.events where id = p_event_id;
  if e.id is null then perform app_private.fail(404, 'That event no longer exists.'); end if;
  select * into h from public.homepage_settings where event_id = p_event_id;
  return jsonb_build_object(
    'themeTitle', coalesce(h.theme_title, e.theme, ''),
    'lineAboveTitle', coalesce(h.line_above_title, ''),
    'slogan', coalesce(h.slogan, e.slogan, ''),
    'highlightsIntro', coalesce(h.highlights_intro, ''),
    'highlights', coalesce((select jsonb_agg(jsonb_build_object('label', x.label, 'icon', x.icon) order by x.sort_order)
                            from public.homepage_highlights x where x.event_id = p_event_id), '[]'::jsonb),
    'sections', (select jsonb_agg(jsonb_build_object(
                   'key', d.section_key, 'label', coalesce(s.label, d.label),
                   'sourceNote', coalesce(s.source_note, d.source_note, ''), 'isVisible', coalesce(s.is_visible, true))
                   order by coalesce(s.sort_order, d.sort_order))
                 from app_private.homepage_section_defaults() d
                 left join public.homepage_sections s on s.event_id = p_event_id and s.section_key = d.section_key),
    'state', e.homepage_state,
    'publishedAt', app_private.iso(h.published_at),
    'publishedByName', (select full_name from public.staff_users where id = h.published_by));
end $$;

/** Saves and publishes the homepage in one step, as the design's one button does. */
create or replace function public.admin_publish_homepage(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_event uuid := (p ->> 'eventId')::uuid;
  v_title text := app_private.cms_text(p, 'themeTitle');
  v_state text := p ->> 'state';
  v_highlights jsonb := coalesce(p -> 'highlights', '[]'::jsonb);
begin
  if not exists (select 1 from public.events where id = v_event) then
    perform app_private.fail(404, 'That event no longer exists.');
  end if;
  if v_title is null then perform app_private.fail(400, 'Give the homepage a theme title.'); end if;
  if v_state not in ('pre_event', 'event_day', 'post_event') then perform app_private.fail(400, 'Choose a homepage state.'); end if;
  if jsonb_array_length(v_highlights) > 8 then perform app_private.fail(400, 'The homepage shows at most 8 highlights.'); end if;

  insert into public.homepage_settings (event_id, theme_title, line_above_title, slogan, highlights_intro, status, published_at, published_by, updated_at)
  values (v_event, v_title, app_private.cms_text(p, 'lineAboveTitle'), app_private.cms_text(p, 'slogan'),
          app_private.cms_text(p, 'highlightsIntro'), 'published', now(), v_staff.id, now())
  on conflict (event_id) do update set
    theme_title = excluded.theme_title, line_above_title = excluded.line_above_title, slogan = excluded.slogan,
    highlights_intro = excluded.highlights_intro, status = 'published', published_at = now(),
    published_by = v_staff.id, updated_at = now();

  delete from public.homepage_highlights where event_id = v_event;
  insert into public.homepage_highlights (event_id, label, icon, sort_order)
  select v_event, trim(h ->> 'label'), h ->> 'icon', n
  from jsonb_array_elements(v_highlights) with ordinality as x(h, n)
  where nullif(trim(h ->> 'label'), '') is not null;

  insert into public.homepage_sections (event_id, section_key, label, source_note, is_visible, sort_order)
  select v_event, d.section_key, d.label, d.source_note,
         coalesce((select (s ->> 'isVisible')::boolean from jsonb_array_elements(p -> 'sections') s
                   where s ->> 'key' = d.section_key limit 1), true),
         d.sort_order
  from app_private.homepage_section_defaults() d
  on conflict (event_id, section_key) do update set is_visible = excluded.is_visible;

  -- public_site() reads these from the event.
  update public.events set theme = v_title, slogan = coalesce(app_private.cms_text(p, 'slogan'), slogan),
    homepage_state = v_state, updated_at = now()
  where id = v_event;

  perform app_private.audit(v_event, v_staff, 'published', 'homepage_settings', v_event, 'Homepage',
                            jsonb_array_length(v_highlights) || ' highlights');
  return public.admin_cms_homepage(v_event);
end $$;

-- ---------------------------------------------------------------------
-- GALLERY
-- ---------------------------------------------------------------------

/** The seeded photos are stored without their bucket; new uploads with it. */
create or replace function app_private.gallery_path(p text) returns text
language sql immutable as $$
  select case when p ~ '^(https?:|/|gallery/)' then p else 'gallery/' || p end
$$;

create or replace function public.admin_cms_gallery(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'view');
begin
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'isPublished', a.is_published,
      'photos', coalesce((select jsonb_agg(jsonb_build_object(
                    'id', ph.id, 'image', app_private.cms_image(app_private.gallery_path(ph.image_path)), 'caption', ph.caption)
                  order by ph.sort_order, ph.created_at)
                  from public.gallery_photos ph where ph.album_id = a.id), '[]'::jsonb))
    order by a.sort_order, a.created_at)
    from public.gallery_albums a where a.event_id = p_event_id), '[]'::jsonb);
end $$;

create or replace function public.admin_save_gallery_album(p_event_id uuid, p_id uuid, p_title text, p_is_published boolean)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  v_title text := nullif(trim(p_title), '');
  a public.gallery_albums;
begin
  if v_title is null then perform app_private.fail(400, 'Give the album a title.'); end if;
  if p_id is null then
    insert into public.gallery_albums (event_id, title, is_published, sort_order)
    values (p_event_id, v_title, coalesce(p_is_published, false),
            (select coalesce(max(sort_order), 0) + 1 from public.gallery_albums where event_id = p_event_id))
    returning * into a;
  else
    update public.gallery_albums set title = v_title, is_published = coalesce(p_is_published, false)
    where id = p_id returning * into a;
    if a.id is null then perform app_private.fail(404, 'That album no longer exists.'); end if;
  end if;
  perform app_private.audit(a.event_id, v_staff, case when p_id is null then 'created' else 'updated' end,
                            'gallery_albums', a.id, a.title, case when a.is_published then 'published' else 'hidden' end);
  return a.id;
end $$;

create or replace function public.admin_delete_gallery_album(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  a public.gallery_albums;
begin
  delete from public.gallery_albums where id = p_id returning * into a;
  if a.id is null then perform app_private.fail(404, 'That album no longer exists.'); end if;
  perform app_private.audit(a.event_id, v_staff, 'deleted', 'gallery_albums', a.id, a.title);
end $$;

create or replace function public.admin_add_gallery_photos(p_album_id uuid, p_paths text[]) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  a public.gallery_albums;
  v_start integer;
begin
  select * into a from public.gallery_albums where id = p_album_id;
  if a.id is null then perform app_private.fail(404, 'That album no longer exists.'); end if;
  select coalesce(max(sort_order), 0) into v_start from public.gallery_photos where album_id = a.id;
  insert into public.gallery_photos (album_id, image_path, sort_order, uploaded_by)
  select a.id, path, v_start + n, v_staff.id from unnest(p_paths) with ordinality as x(path, n);
  perform app_private.audit(a.event_id, v_staff, 'uploaded', 'gallery_albums', a.id, a.title,
                            coalesce(array_length(p_paths, 1), 0) || ' photos');
end $$;

create or replace function public.admin_save_gallery_photo(p_id uuid, p_caption text) returns void
language plpgsql security definer set search_path = public as $$
declare v_staff public.staff_users := app_private.require('content', 'edit');
begin
  update public.gallery_photos set caption = nullif(trim(p_caption), '') where id = p_id;
  if not found then perform app_private.fail(404, 'That photo no longer exists.'); end if;
end $$;

create or replace function public.admin_delete_gallery_photo(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_staff public.staff_users := app_private.require('content', 'edit');
  ph public.gallery_photos;
  a public.gallery_albums;
begin
  delete from public.gallery_photos where id = p_id returning * into ph;
  if ph.id is null then perform app_private.fail(404, 'That photo no longer exists.'); end if;
  select * into a from public.gallery_albums where id = ph.album_id;
  perform app_private.audit(a.event_id, v_staff, 'deleted', 'gallery_photos', ph.id, a.title, ph.caption);
end $$;

-- ---------------------------------------------------------------------
-- WHO MAY CALL WHAT
-- ---------------------------------------------------------------------
do $$
declare f text;
begin
  foreach f in array array[
    'public.admin_cms_announcements(uuid)', 'public.admin_cms_announcement(uuid)', 'public.admin_save_announcement(jsonb)',
    'public.admin_delete_announcement(uuid)',
    'public.admin_cms_program(uuid)', 'public.admin_save_program_item(jsonb)', 'public.admin_set_program_status(uuid, text)',
    'public.admin_delete_program_item(uuid)',
    'public.admin_cms_sponsors(uuid)', 'public.admin_save_sponsor(jsonb)', 'public.admin_delete_sponsor(uuid)',
    'public.admin_save_sponsor_tier(uuid, uuid, text)', 'public.admin_move_sponsor_tier(uuid, text)',
    'public.admin_delete_sponsor_tier(uuid)',
    'public.admin_cms_faqs(uuid)', 'public.admin_save_faq(jsonb)', 'public.admin_delete_faq(uuid)',
    'public.admin_save_faq_topic(uuid, uuid, text)', 'public.admin_delete_faq_topic(uuid)',
    'public.admin_cms_homepage(uuid)', 'public.admin_publish_homepage(jsonb)',
    'public.admin_cms_gallery(uuid)', 'public.admin_save_gallery_album(uuid, uuid, text, boolean)',
    'public.admin_delete_gallery_album(uuid)', 'public.admin_add_gallery_photos(uuid, text[])',
    'public.admin_save_gallery_photo(uuid, text)', 'public.admin_delete_gallery_photo(uuid)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

commit;

notify pgrst, 'reload schema';
