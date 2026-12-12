-- =====================================================================
-- SPCT Alumni Homecoming · CMS + Attendance · Supabase (PostgreSQL) schema
-- Run this whole file once in Supabase → SQL Editor, BEFORE importing the CSVs.
-- Generated from the "SPCT Alumni Homecoming — UI Design" admin screens.
-- =====================================================================

-- gen_random_uuid() is built into PostgreSQL 13+ (Supabase), no extension needed.

-- keeps updated_at current
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- SYSTEM
-- ---------------------------------------------------------------------

-- One row per homecoming. Each event keeps its own registrations, content and reports (Admin · System Settings · Event / Events).
create table public.events (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null,
  theme                  text,
  slogan                 text,
  event_date             date not null,
  start_time             time,
  venue_name             text,
  venue_address          text,
  map_url                text,
  contact_email          text,
  office_hours           text,
  office_phone           text,
  logo_url               text,
  copyright_line         text,
  status                 text not null default 'draft' check (status in ('draft', 'current', 'archived')),
  registration_open      boolean not null default false,
  payment_deadline       date,
  homepage_state         text not null default 'pre_event' check (homepage_state in ('pre_event', 'event_day', 'post_event')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
comment on column public.events.id is 'Primary key';
comment on column public.events.name is 'Event name, e.g. 2027 Grand Alumni Homecoming';
comment on column public.events.theme is 'Theme word shown in handwritten style, e.g. Mindanaoan';
comment on column public.events.slogan is 'Slogan line';
comment on column public.events.event_date is 'Event day';
comment on column public.events.start_time is 'Doors / program start time';
comment on column public.events.venue_name is 'Venue name';
comment on column public.events.venue_address is 'Venue address';
comment on column public.events.map_url is 'Map link (optional)';
comment on column public.events.contact_email is 'Public contact email';
comment on column public.events.office_hours is 'Alumni office hours';
comment on column public.events.office_phone is 'Office phone (optional)';
comment on column public.events.logo_url is 'Seal / logo (Supabase Storage path or URL)';
comment on column public.events.copyright_line is 'Footer copyright line';
comment on column public.events.status is 'draft | current | archived';
comment on column public.events.registration_open is 'Registration is open to the public';
comment on column public.events.payment_deadline is 'Last day to submit payment proof';
comment on column public.events.homepage_state is 'Which homepage variant is live: pre_event | event_day | post_event';
comment on column public.events.created_at is 'Row created';
comment on column public.events.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_events_updated_at before update on public.events for each row execute function public.set_updated_at();

-- Admin roles (Admin · System Settings · Roles).
create table public.roles (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null unique,
  description            text,
  created_at             timestamptz not null default now()
);
comment on column public.roles.id is 'Primary key';
comment on column public.roles.name is 'Role name';
comment on column public.roles.description is 'What the role is for';
comment on column public.roles.created_at is 'Row created';

-- Role × module access matrix: none / view / edit.
create table public.role_permissions (
  id                     uuid primary key default gen_random_uuid(),
  role_id                uuid not null references public.roles(id) on delete cascade,
  module                 text not null check (module in ('dashboard', 'registrants', 'payments', 'checkin', 'raffle', 'content', 'reports', 'exports', 'system')),
  access                 text not null default 'none' check (access in ('none', 'view', 'edit')),
  unique (role_id, module)
);
comment on column public.role_permissions.id is 'Primary key';
comment on column public.role_permissions.role_id is 'Role';
comment on column public.role_permissions.module is 'dashboard | registrants | payments | checkin | raffle | content | reports | exports | system';
comment on column public.role_permissions.access is 'none | view | edit';

-- Admin team members (Admin · System Settings · Team). Sign-in is by email link through Supabase Auth; auth_user_id links the profile once the person signs in.
create table public.staff_users (
  id                     uuid primary key default gen_random_uuid(),
  auth_user_id           uuid unique references auth.users(id) on delete set null,
  full_name              text not null,
  email                  text not null unique,
  role_id                uuid not null references public.roles(id),
  status                 text not null default 'invited' check (status in ('invited', 'active', 'disabled')),
  last_active_at         timestamptz,
  created_at             timestamptz not null default now()
);
comment on column public.staff_users.id is 'Primary key';
comment on column public.staff_users.auth_user_id is 'Supabase Auth user (filled after first sign-in)';
comment on column public.staff_users.full_name is 'Display name';
comment on column public.staff_users.email is 'Sign-in email';
comment on column public.staff_users.role_id is 'Role';
comment on column public.staff_users.status is 'invited | active | disabled';
comment on column public.staff_users.last_active_at is 'Last activity';
comment on column public.staff_users.created_at is 'Row created';

-- ---------------------------------------------------------------------
-- CMS
-- ---------------------------------------------------------------------

-- Homepage hero text and publish state (Admin · CMS · Homepage). One row per event.
create table public.homepage_settings (
  event_id               uuid primary key references public.events(id) on delete cascade,
  theme_title            text,
  line_above_title       text,
  slogan                 text,
  highlights_intro       text,
  status                 text not null default 'draft' check (status in ('draft', 'published')),
  published_at           timestamptz,
  published_by           uuid references public.staff_users(id) on delete set null,
  updated_at             timestamptz not null default now()
);
comment on column public.homepage_settings.event_id is 'Event (also the primary key)';
comment on column public.homepage_settings.theme_title is 'Hero title in handwritten style (~12 characters)';
comment on column public.homepage_settings.line_above_title is 'Small line above the title';
comment on column public.homepage_settings.slogan is 'Hero slogan';
comment on column public.homepage_settings.highlights_intro is 'Intro line above “The night” highlights';
comment on column public.homepage_settings.status is 'draft | published';
comment on column public.homepage_settings.published_at is 'Last published';
comment on column public.homepage_settings.published_by is 'Who last published';
comment on column public.homepage_settings.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_homepage_settings_updated_at before update on public.homepage_settings for each row execute function public.set_updated_at();

-- Which homepage sections show and in what order.
create table public.homepage_sections (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  section_key            text not null check (section_key in ('countdown_stats', 'top_batches', 'program', 'highlights', 'latest_news', 'sponsors', 'closing_banner')),
  label                  text not null,
  source_note            text,
  is_visible             boolean not null default true,
  sort_order             integer not null default 0,
  unique (event_id, section_key)
);
comment on column public.homepage_sections.id is 'Primary key';
comment on column public.homepage_sections.event_id is 'Event this row belongs to';
comment on column public.homepage_sections.section_key is 'countdown_stats | top_batches | program | highlights | latest_news | sponsors | closing_banner';
comment on column public.homepage_sections.label is 'Label in the admin';
comment on column public.homepage_sections.source_note is 'Where the content comes from';
comment on column public.homepage_sections.is_visible is 'Shown on the homepage';
comment on column public.homepage_sections.sort_order is 'Display order';

-- “The night” highlight tiles (max 8 per event).
create table public.homepage_highlights (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  label                  text not null,
  icon                   text not null check (icon in ('people', 'plate', 'microphone', 'medal', 'gift', 'pennant', 'music', 'camera', 'star')),
  sort_order             integer not null default 0
);
comment on column public.homepage_highlights.id is 'Primary key';
comment on column public.homepage_highlights.event_id is 'Event this row belongs to';
comment on column public.homepage_highlights.label is 'Highlight text';
comment on column public.homepage_highlights.icon is 'Icon key';
comment on column public.homepage_highlights.sort_order is 'Display order';

-- Announcement categories used for the public filter.
create table public.announcement_categories (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null unique,
  slug                   text not null unique,
  sort_order             integer not null default 0
);
comment on column public.announcement_categories.id is 'Primary key';
comment on column public.announcement_categories.name is 'Category name';
comment on column public.announcement_categories.slug is 'URL-safe key';
comment on column public.announcement_categories.sort_order is 'Display order';

-- News posts (Admin · CMS · Announcements and Announcement editor). Body is Markdown.
create table public.announcements (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  category_id            uuid references public.announcement_categories(id) on delete set null,
  title                  text not null,
  slug                   text not null,
  summary                text,
  body                   text,
  cover_image_url        text,
  status                 text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  publish_at             timestamptz,
  author_id              uuid references public.staff_users(id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (event_id, slug)
);
comment on column public.announcements.id is 'Primary key';
comment on column public.announcements.event_id is 'Event this row belongs to';
comment on column public.announcements.category_id is 'Category';
comment on column public.announcements.title is 'Title';
comment on column public.announcements.slug is 'URL slug (unique per event)';
comment on column public.announcements.summary is 'Short summary for cards and the homepage';
comment on column public.announcements.body is 'Article body (Markdown)';
comment on column public.announcements.cover_image_url is 'Cover image (Storage path), JPG/PNG at least 1600×900';
comment on column public.announcements.status is 'draft | scheduled | published | archived';
comment on column public.announcements.publish_at is 'Publish date/time (future = scheduled)';
comment on column public.announcements.author_id is 'Author';
comment on column public.announcements.created_at is 'Row created';
comment on column public.announcements.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_announcements_updated_at before update on public.announcements for each row execute function public.set_updated_at();

-- Event-day program timeline (Admin · CMS · Program). Staff set live status on event day; the public Program page updates live.
create table public.program_items (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  start_time             time not null,
  end_time               time,
  title                  text not null,
  location               text,
  speaker                text,
  description            text,
  status                 text not null default 'upcoming' check (status in ('upcoming', 'happening_now', 'completed', 'cancelled')),
  sort_order             integer not null default 0,
  updated_at             timestamptz not null default now()
);
comment on column public.program_items.id is 'Primary key';
comment on column public.program_items.event_id is 'Event this row belongs to';
comment on column public.program_items.start_time is 'Start time';
comment on column public.program_items.end_time is 'End time (optional)';
comment on column public.program_items.title is 'Item';
comment on column public.program_items.location is 'Where';
comment on column public.program_items.speaker is 'Speaker / host';
comment on column public.program_items.description is 'Details (optional)';
comment on column public.program_items.status is 'upcoming | happening_now | completed | cancelled';
comment on column public.program_items.sort_order is 'Display order';
comment on column public.program_items.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_program_items_updated_at before update on public.program_items for each row execute function public.set_updated_at();

-- Sponsor tiers.
create table public.sponsor_tiers (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  sort_order             integer not null default 0,
  unique (event_id, name)
);
comment on column public.sponsor_tiers.id is 'Primary key';
comment on column public.sponsor_tiers.event_id is 'Event this row belongs to';
comment on column public.sponsor_tiers.name is 'Tier name';
comment on column public.sponsor_tiers.sort_order is 'Display order (1 = top tier)';

-- Sponsors with logo and links (Admin · CMS · Sponsors).
create table public.sponsors (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  tier_id                uuid not null references public.sponsor_tiers(id) on delete restrict,
  name                   text not null,
  description            text,
  logo_url               text,
  website_url            text,
  facebook_url           text,
  is_visible             boolean not null default true,
  sort_order             integer not null default 0
);
comment on column public.sponsors.id is 'Primary key';
comment on column public.sponsors.event_id is 'Event this row belongs to';
comment on column public.sponsors.tier_id is 'Tier';
comment on column public.sponsors.name is 'Sponsor name';
comment on column public.sponsors.description is 'One-line description';
comment on column public.sponsors.logo_url is 'Logo (Storage path)';
comment on column public.sponsors.website_url is 'Website link';
comment on column public.sponsors.facebook_url is 'Facebook link';
comment on column public.sponsors.is_visible is 'Shown on the public site';
comment on column public.sponsors.sort_order is 'Order within tier';

-- FAQ topics used for the public topic filter.
create table public.faq_topics (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  sort_order             integer not null default 0,
  unique (event_id, name)
);
comment on column public.faq_topics.id is 'Primary key';
comment on column public.faq_topics.event_id is 'Event this row belongs to';
comment on column public.faq_topics.name is 'Topic name';
comment on column public.faq_topics.sort_order is 'Display order';

-- Questions and answers (Admin · CMS · FAQs).
create table public.faqs (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  topic_id               uuid not null references public.faq_topics(id) on delete cascade,
  question               text not null,
  answer                 text not null,
  is_published           boolean not null default true,
  sort_order             integer not null default 0
);
comment on column public.faqs.id is 'Primary key';
comment on column public.faqs.event_id is 'Event this row belongs to';
comment on column public.faqs.topic_id is 'Topic';
comment on column public.faqs.question is 'Question';
comment on column public.faqs.answer is 'Answer (Markdown allowed)';
comment on column public.faqs.is_published is 'Shown on the public FAQs page';
comment on column public.faqs.sort_order is 'Order within topic';

-- Photo albums, shown after the event (Admin · CMS · Gallery).
create table public.gallery_albums (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  title                  text not null,
  is_published           boolean not null default false,
  sort_order             integer not null default 0,
  created_at             timestamptz not null default now()
);
comment on column public.gallery_albums.id is 'Primary key';
comment on column public.gallery_albums.event_id is 'Event this row belongs to';
comment on column public.gallery_albums.title is 'Album name';
comment on column public.gallery_albums.is_published is 'Shown on the public site';
comment on column public.gallery_albums.sort_order is 'Display order';
comment on column public.gallery_albums.created_at is 'Row created';

-- Photos in an album. Files live in Supabase Storage; image_path is the object path.
create table public.gallery_photos (
  id                     uuid primary key default gen_random_uuid(),
  album_id               uuid not null references public.gallery_albums(id) on delete cascade,
  image_path             text not null,
  caption                text,
  sort_order             integer not null default 0,
  uploaded_by            uuid references public.staff_users(id) on delete set null,
  created_at             timestamptz not null default now()
);
comment on column public.gallery_photos.id is 'Primary key';
comment on column public.gallery_photos.album_id is 'Album';
comment on column public.gallery_photos.image_path is 'Storage object path (bucket: gallery)';
comment on column public.gallery_photos.caption is 'Caption';
comment on column public.gallery_photos.sort_order is 'Order in album';
comment on column public.gallery_photos.uploaded_by is 'Uploader';
comment on column public.gallery_photos.created_at is 'Row created';

-- ---------------------------------------------------------------------
-- REGISTRATION
-- ---------------------------------------------------------------------

-- Graduating batches (Admin · Registrants · Batches). Seed has only the batches seen in the design; add the rest of the 71 active batches.
create table public.batches (
  id                     uuid primary key default gen_random_uuid(),
  year                   integer not null unique,
  label                  text not null,
  is_active              boolean not null default true
);
comment on column public.batches.id is 'Primary key';
comment on column public.batches.year is 'Graduation year';
comment on column public.batches.label is 'Display label, e.g. Batch 2002';
comment on column public.batches.is_active is 'Listed on the public batch page';

-- Ticket types and pricing (Register · Step 3 “How are you coming?”).
create table public.registration_types (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  description            text,
  base_fee               numeric(10,2) not null default 0,
  max_guests             integer not null default 0,
  guest_fee              numeric(10,2) not null default 0,
  is_available           boolean not null default true,
  sort_order             integer not null default 0,
  unique (event_id, name)
);
comment on column public.registration_types.id is 'Primary key';
comment on column public.registration_types.event_id is 'Event this row belongs to';
comment on column public.registration_types.name is 'Type name';
comment on column public.registration_types.description is 'Short helper text';
comment on column public.registration_types.base_fee is 'Fee for the alumnus (PHP)';
comment on column public.registration_types.max_guests is 'Maximum guests allowed';
comment on column public.registration_types.guest_fee is 'Fee per guest (PHP)';
comment on column public.registration_types.is_available is 'Selectable on the registration form';
comment on column public.registration_types.sort_order is 'Display order';

-- One alumnus registration for an event (Register steps 1–6, Admin · Registrants). payment_status is a summary column; the payment submissions table belongs to the Payments module and is not part of this package.
create table public.registrants (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  registration_no        text not null unique,
  qr_token               text not null unique,
  batch_id               uuid not null references public.batches(id) on delete restrict,
  registration_type_id   uuid not null references public.registration_types(id) on delete restrict,
  first_name             text not null,
  middle_name            text,
  last_name              text not null,
  nickname               text,
  email                  text not null,
  mobile                 text,
  city                   text,
  country                text,
  photo_url              text,
  department             text check (department in ('elementary', 'high_school', 'senior_high', 'college')),
  program_course         text,
  student_no             text,
  section                text,
  show_name_on_batch     boolean not null default false,
  accessibility_needs    text,
  special_instructions   text,
  total_amount           numeric(10,2) not null default 0,
  registration_status    text not null default 'pending' check (registration_status in ('pending', 'confirmed', 'cancelled')),
  payment_status         text not null default 'unpaid' check (payment_status in ('unpaid', 'cash_pending', 'waived', 'pending_verification', 'verified', 'rejected', 'refund_pending', 'refunded')),
  raffle_eligible        boolean not null default true,
  consented_at           timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
comment on column public.registrants.id is 'Primary key';
comment on column public.registrants.event_id is 'Event this row belongs to';
comment on column public.registrants.registration_no is 'Public number, e.g. SPCT-AH-2027-000482';
comment on column public.registrants.qr_token is 'Secret value encoded in the QR pass';
comment on column public.registrants.batch_id is 'Graduating batch';
comment on column public.registrants.registration_type_id is 'Ticket type';
comment on column public.registrants.first_name is 'First name';
comment on column public.registrants.middle_name is 'Middle name';
comment on column public.registrants.last_name is 'Last name';
comment on column public.registrants.nickname is 'Nickname in school';
comment on column public.registrants.email is 'Email (used for the sign-in link; never shown at check-in)';
comment on column public.registrants.mobile is 'Mobile number in E.164, e.g. +639171234567';
comment on column public.registrants.city is 'City where they live';
comment on column public.registrants.country is 'Country';
comment on column public.registrants.photo_url is 'Optional photo (Storage path)';
comment on column public.registrants.department is 'elementary | high_school | senior_high | college';
comment on column public.registrants.program_course is 'Program or course, e.g. BS Accountancy';
comment on column public.registrants.student_no is 'Student number (optional)';
comment on column public.registrants.section is 'Section';
comment on column public.registrants.show_name_on_batch is 'Opt-in: show name on the public batch page';
comment on column public.registrants.accessibility_needs is 'Accessibility needs';
comment on column public.registrants.special_instructions is 'Special instructions';
comment on column public.registrants.total_amount is 'Total due (PHP) = base_fee + guests × guest_fee';
comment on column public.registrants.registration_status is 'pending | confirmed | cancelled';
comment on column public.registrants.payment_status is 'unpaid | cash_pending | waived | pending_verification | verified | rejected | refund_pending | refunded · kept in step with the latest row in payments by a trigger';
comment on column public.registrants.raffle_eligible is 'Can join the raffle';
comment on column public.registrants.consented_at is 'Privacy / terms consent time (Step 6)';
comment on column public.registrants.created_at is 'Row created';
comment on column public.registrants.updated_at is 'Row last updated (auto by trigger)';
create trigger trg_registrants_updated_at before update on public.registrants for each row execute function public.set_updated_at();

-- Guests registered under an alumnus (Register · Step 4, Admin · Registrants · Guests).
create table public.guests (
  id                     uuid primary key default gen_random_uuid(),
  registrant_id          uuid not null references public.registrants(id) on delete cascade,
  full_name              text not null,
  relationship           text not null check (relationship in ('spouse_partner', 'child', 'sibling', 'parent', 'friend', 'other')),
  meal                   text not null default 'regular' check (meal in ('regular', 'vegetarian', 'no_pork')),
  mobile                 text,
  raffle_eligible        boolean not null default true,
  created_at             timestamptz not null default now()
);
comment on column public.guests.id is 'Primary key';
comment on column public.guests.registrant_id is 'Alumnus who registered the guest';
comment on column public.guests.full_name is 'Guest name';
comment on column public.guests.relationship is 'spouse_partner | child | sibling | parent | friend | other';
comment on column public.guests.meal is 'regular | vegetarian | no_pork';
comment on column public.guests.mobile is 'Mobile (optional)';
comment on column public.guests.raffle_eligible is 'Can join the raffle';
comment on column public.guests.created_at is 'Row created';

-- Internal notes on a registrant, visible to admins only.
create table public.registrant_notes (
  id                     uuid primary key default gen_random_uuid(),
  registrant_id          uuid not null references public.registrants(id) on delete cascade,
  staff_user_id          uuid references public.staff_users(id) on delete set null,
  note                   text not null,
  created_at             timestamptz not null default now()
);
comment on column public.registrant_notes.id is 'Primary key';
comment on column public.registrant_notes.registrant_id is 'Registrant';
comment on column public.registrant_notes.staff_user_id is 'Author';
comment on column public.registrant_notes.note is 'Note text';
comment on column public.registrant_notes.created_at is 'Row created';

-- ---------------------------------------------------------------------
-- ATTENDANCE
-- ---------------------------------------------------------------------

-- Entry points where check-in happens.
create table public.checkin_gates (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  name                   text not null,
  sort_order             integer not null default 0,
  unique (event_id, name)
);
comment on column public.checkin_gates.id is 'Primary key';
comment on column public.checkin_gates.event_id is 'Event this row belongs to';
comment on column public.checkin_gates.name is 'Gate name';
comment on column public.checkin_gates.sort_order is 'Display order';

-- Tablets running the check-in app (Admin · Check-In Station · Live monitor). The app can work offline and sync later.
create table public.checkin_devices (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  gate_id                uuid references public.checkin_gates(id) on delete set null,
  name                   text not null,
  assigned_staff_id      uuid references public.staff_users(id) on delete set null,
  status                 text not null default 'offline' check (status in ('online', 'offline', 'retired')),
  unsynced_count         integer not null default 0,
  last_seen_at           timestamptz
);
comment on column public.checkin_devices.id is 'Primary key';
comment on column public.checkin_devices.event_id is 'Event this row belongs to';
comment on column public.checkin_devices.gate_id is 'Gate the device is at';
comment on column public.checkin_devices.name is 'Device name';
comment on column public.checkin_devices.assigned_staff_id is 'Staff using it';
comment on column public.checkin_devices.status is 'online | offline | retired';
comment on column public.checkin_devices.unsynced_count is 'Check-ins waiting to sync (reported by the device)';
comment on column public.checkin_devices.last_seen_at is 'Last heartbeat';

-- Attendance log: one row per person admitted (the alumnus, or one of their guests). guest_id is empty for the alumnus. Feeds the Live monitor, Attendance list and Attendance report.
create table public.check_ins (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid not null references public.events(id) on delete cascade,
  registrant_id          uuid not null references public.registrants(id) on delete cascade,
  guest_id               uuid references public.guests(id) on delete cascade,
  attendee_type          text not null check (attendee_type in ('alumni', 'guest')),
  checked_in_at          timestamptz not null default now(),
  gate_id                uuid references public.checkin_gates(id) on delete set null,
  device_id              uuid references public.checkin_devices(id) on delete set null,
  staff_user_id          uuid references public.staff_users(id) on delete set null,
  method                 text not null default 'qr_scan' check (method in ('qr_scan', 'manual_search', 'override')),
  override_reason        text,
  client_uuid            uuid unique,
  synced_at              timestamptz not null default now(),
  check ((attendee_type = 'guest') = (guest_id is not null)),
  check (method = 'qr_scan' or override_reason is not null)
);
comment on column public.check_ins.id is 'Primary key';
comment on column public.check_ins.event_id is 'Event this row belongs to';
comment on column public.check_ins.registrant_id is 'Registration being admitted';
comment on column public.check_ins.guest_id is 'Guest admitted (empty = the alumnus)';
comment on column public.check_ins.attendee_type is 'alumni | guest';
comment on column public.check_ins.checked_in_at is 'Time admitted (device time)';
comment on column public.check_ins.gate_id is 'Gate';
comment on column public.check_ins.device_id is 'Device used';
comment on column public.check_ins.staff_user_id is 'Staff who checked them in';
comment on column public.check_ins.method is 'qr_scan | manual_search | override';
comment on column public.check_ins.override_reason is 'Required for override / manual check-ins';
comment on column public.check_ins.client_uuid is 'ID made on the device, so an offline check-in that syncs twice is stored once';
comment on column public.check_ins.synced_at is 'When the server received it';

-- ---------------------------------------------------------------------
-- PAYMENTS
-- ---------------------------------------------------------------------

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

-- ---------------------------------------------------------------------
-- RAFFLE
-- ---------------------------------------------------------------------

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
-- SYSTEM
-- ---------------------------------------------------------------------

-- Read-only record of admin actions (Admin · System Settings · Audit log). Insert-only.
create table public.audit_logs (
  id                     uuid primary key default gen_random_uuid(),
  event_id               uuid references public.events(id) on delete cascade,
  staff_user_id          uuid references public.staff_users(id) on delete set null,
  action                 text not null,
  record_type            text,
  record_id              uuid,
  record_label           text,
  details                text,
  created_at             timestamptz not null default now()
);
comment on column public.audit_logs.id is 'Primary key';
comment on column public.audit_logs.event_id is 'Event';
comment on column public.audit_logs.staff_user_id is 'Who did it';
comment on column public.audit_logs.action is 'Action key, e.g. published, rejected_payment, override_check_in';
comment on column public.audit_logs.record_type is 'Table name of the record';
comment on column public.audit_logs.record_id is 'ID of the record';
comment on column public.audit_logs.record_label is 'Human-readable record name';
comment on column public.audit_logs.details is 'Extra details';
comment on column public.audit_logs.created_at is 'Row created';

-- ---------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------
create index on public.announcements (event_id, status, publish_at desc);
create index on public.program_items (event_id, sort_order);
create index on public.sponsors (tier_id, sort_order);
create index on public.faqs (topic_id, sort_order);
create index on public.gallery_photos (album_id, sort_order);
create index on public.registrants (event_id, batch_id);
create index on public.registrants (lower(last_name), lower(first_name));
create index on public.registrants (lower(email));
create index on public.registrants (mobile);
create index on public.guests (registrant_id);
create index on public.check_ins (event_id, checked_in_at desc);
create index on public.check_ins (registrant_id);
create index on public.audit_logs (event_id, created_at desc);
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
-- a person can only be checked in once
create unique index check_ins_one_per_alumnus on public.check_ins (registrant_id) where guest_id is null;
create unique index check_ins_one_per_guest   on public.check_ins (guest_id)      where guest_id is not null;

-- ---------------------------------------------------------------------
-- ATTENDANCE VIEWS (security_invoker so the caller's RLS applies)
-- ---------------------------------------------------------------------

-- Admin · Check-In Station · Attendance list (one row per alumnus checked in)
create or replace view public.v_attendance_list with (security_invoker = true) as
select c.event_id,
       r.id               as registrant_id,
       r.registration_no,
       r.first_name || ' ' || r.last_name as alumnus,
       b.label            as batch,
       (select count(*) from public.check_ins g
         where g.registrant_id = r.id and g.guest_id is not null) as guests_in,
       c.checked_in_at,
       gt.name            as gate,
       s.full_name        as checked_in_by,
       c.method,
       c.override_reason
from public.check_ins c
join public.registrants r on r.id = c.registrant_id
join public.batches b     on b.id = r.batch_id
left join public.checkin_gates gt on gt.id = c.gate_id
left join public.staff_users s    on s.id = c.staff_user_id
where c.guest_id is null;

-- Live monitor headline numbers: "842 of 1,250 alumni · 67%", "Guests in 76 of 120"
create or replace view public.v_attendance_summary with (security_invoker = true) as
select e.id as event_id,
       (select count(*) from public.registrants r where r.event_id = e.id and r.registration_status <> 'cancelled') as alumni_expected,
       (select count(*) from public.check_ins c where c.event_id = e.id and c.guest_id is null)                     as alumni_checked_in,
       (select count(*) from public.guests g join public.registrants r on r.id = g.registrant_id
         where r.event_id = e.id and r.registration_status <> 'cancelled')                                          as guests_expected,
       (select count(*) from public.check_ins c where c.event_id = e.id and c.guest_id is not null)                 as guests_checked_in,
       (select count(*) from public.check_ins c where c.event_id = e.id and c.method <> 'qr_scan')                  as overrides_and_manual
from public.events e;

-- Attendance "By batch" percentages
create or replace view public.v_attendance_by_batch with (security_invoker = true) as
select r.event_id, b.year, b.label as batch,
       count(*)                                            as registered,
       count(c.id)                                         as checked_in,
       round(100.0 * count(c.id) / nullif(count(*), 0), 0) as attendance_pct
from public.registrants r
join public.batches b on b.id = r.batch_id
left join public.check_ins c on c.registrant_id = r.id and c.guest_id is null
where r.registration_status <> 'cancelled'
group by r.event_id, b.year, b.label;

-- Reports · Attendance: check-ins per hour (Philippine time)
create or replace view public.v_checkins_by_hour with (security_invoker = true) as
select event_id,
       date_trunc('hour', checked_in_at at time zone 'Asia/Manila') as hour_local,
       count(*) as check_ins
from public.check_ins
group by event_id, date_trunc('hour', checked_in_at at time zone 'Asia/Manila');

-- Reports · Attendance: by gate with share
create or replace view public.v_checkins_by_gate with (security_invoker = true) as
select c.event_id, g.name as gate, count(*) as check_ins,
       round(100.0 * count(*) / sum(count(*)) over (partition by c.event_id), 0) as share_pct
from public.check_ins c
left join public.checkin_gates g on g.id = c.gate_id
group by c.event_id, g.name;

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
-- ROW LEVEL SECURITY
-- Staff sign in with Supabase Auth; staff_users.auth_user_id links them.
-- has_permission() reads the role_permissions matrix.
-- ---------------------------------------------------------------------
create or replace function public.has_permission(p_module text, p_level text default 'view')
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff_users s
    join public.role_permissions rp on rp.role_id = s.role_id
    where s.auth_user_id = auth.uid()
      and s.status = 'active'
      and rp.module = p_module
      and (rp.access = 'edit' or (p_level = 'view' and rp.access = 'view'))
  );
$$;

alter table public.events enable row level security;
create policy "events: staff read" on public.events for select to authenticated using (public.has_permission('system','view'));
create policy "events: staff write" on public.events for all to authenticated using (public.has_permission('system','edit')) with check (public.has_permission('system','edit'));
create policy "events: public read" on public.events for select to anon, authenticated using (status <> 'draft');

alter table public.roles enable row level security;
create policy "roles: staff read" on public.roles for select to authenticated using (public.has_permission('system','view'));
create policy "roles: staff write" on public.roles for all to authenticated using (public.has_permission('system','edit')) with check (public.has_permission('system','edit'));

alter table public.role_permissions enable row level security;
create policy "role_permissions: staff read" on public.role_permissions for select to authenticated using (public.has_permission('system','view'));
create policy "role_permissions: staff write" on public.role_permissions for all to authenticated using (public.has_permission('system','edit')) with check (public.has_permission('system','edit'));

alter table public.staff_users enable row level security;
create policy "staff_users: staff read" on public.staff_users for select to authenticated using (public.has_permission('system','view'));
create policy "staff_users: staff write" on public.staff_users for all to authenticated using (public.has_permission('system','edit')) with check (public.has_permission('system','edit'));

alter table public.homepage_settings enable row level security;
create policy "homepage_settings: staff read" on public.homepage_settings for select to authenticated using (public.has_permission('content','view'));
create policy "homepage_settings: staff write" on public.homepage_settings for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "homepage_settings: public read" on public.homepage_settings for select to anon, authenticated using (status = 'published');

alter table public.homepage_sections enable row level security;
create policy "homepage_sections: staff read" on public.homepage_sections for select to authenticated using (public.has_permission('content','view'));
create policy "homepage_sections: staff write" on public.homepage_sections for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "homepage_sections: public read" on public.homepage_sections for select to anon, authenticated using (is_visible);

alter table public.homepage_highlights enable row level security;
create policy "homepage_highlights: staff read" on public.homepage_highlights for select to authenticated using (public.has_permission('content','view'));
create policy "homepage_highlights: staff write" on public.homepage_highlights for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "homepage_highlights: public read" on public.homepage_highlights for select to anon, authenticated using (true);

alter table public.announcement_categories enable row level security;
create policy "announcement_categories: staff read" on public.announcement_categories for select to authenticated using (public.has_permission('content','view'));
create policy "announcement_categories: staff write" on public.announcement_categories for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "announcement_categories: public read" on public.announcement_categories for select to anon, authenticated using (true);

alter table public.announcements enable row level security;
create policy "announcements: staff read" on public.announcements for select to authenticated using (public.has_permission('content','view'));
create policy "announcements: staff write" on public.announcements for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "announcements: public read" on public.announcements for select to anon, authenticated using (status in ('published','scheduled') and publish_at <= now());

alter table public.program_items enable row level security;
create policy "program_items: staff read" on public.program_items for select to authenticated using (public.has_permission('content','view'));
create policy "program_items: staff write" on public.program_items for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "program_items: public read" on public.program_items for select to anon, authenticated using (true);

alter table public.sponsor_tiers enable row level security;
create policy "sponsor_tiers: staff read" on public.sponsor_tiers for select to authenticated using (public.has_permission('content','view'));
create policy "sponsor_tiers: staff write" on public.sponsor_tiers for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "sponsor_tiers: public read" on public.sponsor_tiers for select to anon, authenticated using (true);

alter table public.sponsors enable row level security;
create policy "sponsors: staff read" on public.sponsors for select to authenticated using (public.has_permission('content','view'));
create policy "sponsors: staff write" on public.sponsors for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "sponsors: public read" on public.sponsors for select to anon, authenticated using (is_visible);

alter table public.faq_topics enable row level security;
create policy "faq_topics: staff read" on public.faq_topics for select to authenticated using (public.has_permission('content','view'));
create policy "faq_topics: staff write" on public.faq_topics for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "faq_topics: public read" on public.faq_topics for select to anon, authenticated using (true);

alter table public.faqs enable row level security;
create policy "faqs: staff read" on public.faqs for select to authenticated using (public.has_permission('content','view'));
create policy "faqs: staff write" on public.faqs for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "faqs: public read" on public.faqs for select to anon, authenticated using (is_published);

alter table public.gallery_albums enable row level security;
create policy "gallery_albums: staff read" on public.gallery_albums for select to authenticated using (public.has_permission('content','view'));
create policy "gallery_albums: staff write" on public.gallery_albums for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "gallery_albums: public read" on public.gallery_albums for select to anon, authenticated using (is_published);

alter table public.gallery_photos enable row level security;
create policy "gallery_photos: staff read" on public.gallery_photos for select to authenticated using (public.has_permission('content','view'));
create policy "gallery_photos: staff write" on public.gallery_photos for all to authenticated using (public.has_permission('content','edit')) with check (public.has_permission('content','edit'));
create policy "gallery_photos: public read" on public.gallery_photos for select to anon, authenticated using (exists (select 1 from public.gallery_albums a where a.id = album_id and a.is_published));

alter table public.batches enable row level security;
create policy "batches: staff read" on public.batches for select to authenticated using (public.has_permission('registrants','view'));
create policy "batches: staff write" on public.batches for all to authenticated using (public.has_permission('registrants','edit')) with check (public.has_permission('registrants','edit'));
create policy "batches: public read" on public.batches for select to anon, authenticated using (is_active);

alter table public.registration_types enable row level security;
create policy "registration_types: staff read" on public.registration_types for select to authenticated using (public.has_permission('registrants','view'));
create policy "registration_types: staff write" on public.registration_types for all to authenticated using (public.has_permission('registrants','edit')) with check (public.has_permission('registrants','edit'));
create policy "registration_types: public read" on public.registration_types for select to anon, authenticated using (is_available);

alter table public.registrants enable row level security;
create policy "registrants: staff read" on public.registrants for select to authenticated using (public.has_permission('registrants','view'));
create policy "registrants: staff write" on public.registrants for all to authenticated using (public.has_permission('registrants','edit')) with check (public.has_permission('registrants','edit'));
create policy "registrants: check-in staff read" on public.registrants for select to authenticated using (public.has_permission('checkin','view'));

alter table public.guests enable row level security;
create policy "guests: staff read" on public.guests for select to authenticated using (public.has_permission('registrants','view'));
create policy "guests: staff write" on public.guests for all to authenticated using (public.has_permission('registrants','edit')) with check (public.has_permission('registrants','edit'));
create policy "guests: check-in staff read" on public.guests for select to authenticated using (public.has_permission('checkin','view'));

alter table public.registrant_notes enable row level security;
create policy "registrant_notes: staff read" on public.registrant_notes for select to authenticated using (public.has_permission('registrants','view'));
create policy "registrant_notes: staff write" on public.registrant_notes for all to authenticated using (public.has_permission('registrants','edit')) with check (public.has_permission('registrants','edit'));

alter table public.checkin_gates enable row level security;
create policy "checkin_gates: staff read" on public.checkin_gates for select to authenticated using (public.has_permission('checkin','view'));
create policy "checkin_gates: staff write" on public.checkin_gates for all to authenticated using (public.has_permission('checkin','edit')) with check (public.has_permission('checkin','edit'));

alter table public.checkin_devices enable row level security;
create policy "checkin_devices: staff read" on public.checkin_devices for select to authenticated using (public.has_permission('checkin','view'));
create policy "checkin_devices: staff write" on public.checkin_devices for all to authenticated using (public.has_permission('checkin','edit')) with check (public.has_permission('checkin','edit'));

alter table public.check_ins enable row level security;
create policy "check_ins: staff read" on public.check_ins for select to authenticated using (public.has_permission('checkin','view'));
create policy "check_ins: staff write" on public.check_ins for all to authenticated using (public.has_permission('checkin','edit')) with check (public.has_permission('checkin','edit'));
create policy "check_ins: check-in staff read" on public.check_ins for select to authenticated using (public.has_permission('checkin','view'));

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

alter table public.audit_logs enable row level security;
create policy "audit_logs: staff read" on public.audit_logs for select to authenticated using (public.has_permission('system','view'));
create policy "audit_logs: staff insert" on public.audit_logs for insert to authenticated with check (exists (select 1 from public.staff_users s where s.auth_user_id = auth.uid() and s.status = 'active'));

-- Staff can always read their own profile (needed before permissions resolve)
create policy "staff_users: read self" on public.staff_users for select to authenticated using (auth_user_id = auth.uid());

-- NOTE: the public registration form and "My registration" should write through an
-- Edge Function or a security-definer RPC, not direct table inserts from anon.
