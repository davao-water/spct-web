# SPCT Alumni Homecoming — database for Supabase

CMS, attendance, payments and raffle. Built from the admin screens in the "SPCT Alumni Homecoming — UI Design" artifact.

## Files
- `01_schema.sql`: tables, constraints, indexes, triggers, report views, Row Level Security
- `csv/`: one CSV per table with sample data from the designs, **numbered in import order**
- `02_seed_data.sql`: the same sample data as SQL inserts (use this OR the CSVs)
- `data_dictionary.csv`: every table and column with type, keys and allowed values
- `03_upgrade_add_payments_raffle.sql`: **only if you already ran the first 01_schema.sql** (25 tables). Adds Payments + Raffle.
- `04_upgrade_sample_data.sql`: sample rows for the new tables, to go with 03
- `05_frontend_api.sql`: **what the spct-web app calls.** Run it on every database (new or upgraded). Safe to run again.
- `06_public_announcements.sql`: the Announcements page and each announcement's own page (`public_announcements`, `public_announcement`). Also moves the sample announcements to October–November 2026 so they show, and matches the dates they mention to the event's. Run it after `05`. Safe to run again.
- `07_public_pages.sql`: the Program, Batches, Sponsors and FAQs pages (`public_program`, `public_batch_ranking`, `public_sponsors`, `public_faqs`). Also gives the sample program items their details and, until the event, sets them back to upcoming. Run it after `06`. Safe to run again.
- `08_admin_cms.sql`: the staff CMS screens (Homepage, Announcements, Program, Sponsors, FAQs, Gallery): `admin_cms_*` to read, `admin_save_*` / `admin_delete_*` to change, `admin_set_program_status`, `admin_move_sponsor_tier`, `admin_add_gallery_photos` and `admin_publish_homepage`. Each checks the Roles matrix’s content module and writes to the audit log. Publishing the homepage also copies its theme title, slogan and state onto the event, where `public_site()` reads them. Run it after `07`. Safe to run again.
- `09_admin_registrants.sql`: the Registrants screens (All registrants, a registrant's record, Guests, Batches) and Payments (`admin_registrant_rows`, `admin_save_registrant`, `admin_set_registration_status`, `admin_guest_rows`, `admin_batch_stats`, `admin_payment_rows`, `admin_record_payment`, `admin_waive_payment`, `admin_refund_payment` and the rest). Checks the Roles matrix's registrants and payments modules. Run it after `08`. Safe to run again.
- `10_admin_checkin_raffle.sql`: the Check-In Station (`admin_checkin_monitor`, `admin_attendance`, `admin_check_in`, `admin_undo_check_in`, `admin_set_gates_open`) and Raffle Control (`admin_raffle_session`, `admin_raffle_draw`, `admin_raffle_confirm`, `admin_raffle_redraw`, `admin_raffle_undo_draw`, prizes). The raffle winner is picked in the database, never in the browser. Run it after `08`. Safe to run again.
- `11_admin_settings.sql`: System Settings (Event, Registration types and payment methods, Team, Roles, Audit log, Events). Checks the system module, and refuses any change that would lock everyone out of settings. Run it after `08`. Safe to run again.
- `12_admin_reports.sql`: Reports (`admin_report_registrations`, `admin_report_payments`, `admin_report_attendance`, `admin_report_raffle`) and Exports (`admin_export`, `admin_export_history`; every export is written to the audit log). Read-only apart from those audit rows. Run it after `08`. Safe to run again.

## Connect the app (spct-web)
The app uses Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set, and its built-in sample data when they aren't.

1. **Database:** run `05_frontend_api.sql`, then `06_public_announcements.sql`, then `07_public_pages.sql`, then `08_admin_cms.sql` to `12_admin_reports.sql` in order in the SQL Editor (after `01` + `02`, or after `03` + `04` on the database you already had). It adds the columns the screens show, registrant sessions, staff notifications, the Storage buckets and their rules, and the functions the app calls. Your data is kept.
2. **Keys:** Project Settings → API. Copy the Project URL and the `anon` public key into the app's `.env.development` (or `.env.production`):
   ```
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>
   ```
   Never put the `service_role` key in the app.
3. **Sign-in links:** Authentication → URL Configuration. Set the Site URL to where the app is served, and add both of these to Redirect URLs, for each host you use (e.g. `http://localhost:5173` too):
   - `https://<host>/spct/alumni/auth`: staff sign-in
   - `https://<host>/spct/alumni/my-registration/record`: a registrant's My Registration link
4. **Email:** Authentication → Emails → SMTP Settings. Set up your own SMTP. Supabase's built-in mailer only sends to your project's team members, a few emails an hour, so registrants wouldn't get their links. Edit the **Magic Link** template if you want your own wording; staff and registrants both get it.
5. **Staff:** add each person to `staff_users` with their email, a role and status `invited`. They open `/spct/alumni/auth`, ask for a link, and the first sign-in links their login and makes them `active`. What they can see and change comes from `role_permissions` (Settings → Roles). Anyone else who asks for a link gets "This email isn't on the event team."
6. **Registration window:** submissions are accepted only while `registration_settings.status` is `open` and today is between `opens_on` and `closes_on`. The sample opens on 1 Aug 2027; clear `opens_on` to test now.
7. **Images:** upload to the public buckets (`branding`, `sponsors`, `announcements`, `gallery`, `raffle`), then store the path as `bucket/file`, e.g. `events.host_logo_url = 'branding/dosmildos-2002.png'` or `payment_methods.image_url = 'branding/gcash-qr.png'`. Full URLs work too. The hero shows the host batch only once it has a logo.
8. **Receipts:** registrants upload into the private `payment-proofs` bucket (`incoming/…`). Only staff whose role can view Payments can open them, through links that last an hour.

## Already ran the first schema (25 tables)?
Don't run `01_schema.sql` again: it would fail because the tables already exist.
1. SQL Editor → run `03_upgrade_add_payments_raffle.sql`. It adds the 6 Payments and Raffle tables, their views, rules and security, and lets `registrants.payment_status` also be `refund_pending` / `refunded`. Your existing data is kept.
2. If you loaded the first sample data, run `04_upgrade_sample_data.sql` to add the sample payments and raffle draws.

Each file runs as one transaction: if anything fails, nothing is changed.

## How to import (new database)
1. Supabase → **SQL Editor** → paste all of `01_schema.sql` → Run.
2. Load the data, either way:
   - **CSV**: Table Editor → open the table → **Insert → Import data from CSV** → pick the matching file. Go in number order (01 → 31) so linked rows exist first.
   - **SQL** (faster): paste `02_seed_data.sql` into the SQL Editor → Run.
3. Run `05_frontend_api.sql` to `12_admin_reports.sql` in order, then follow **Connect the app** below.

Empty CSV cells import as NULL. Times are Philippine time (`+08`).

## Tables
| # | Group | Table | Rows | Purpose |
|---|---|---|---|---|
| 1 | System | `events` | 1 | One row per homecoming. Each event keeps its own registrations, content and reports (Admin · System Settings · Event / Events). |
| 2 | System | `roles` | 5 | Admin roles (Admin · System Settings · Roles). |
| 3 | System | `role_permissions` | 45 | Role × module access matrix: none / view / edit. |
| 4 | System | `staff_users` | 5 | Admin team members (Admin · System Settings · Team). Sign-in is by email link through Supabase Auth; auth_user_id links the profile once the person signs in. |
| 5 | CMS | `homepage_settings` | 1 | Homepage hero text and publish state (Admin · CMS · Homepage). One row per event. |
| 6 | CMS | `homepage_sections` | 7 | Which homepage sections show and in what order. |
| 7 | CMS | `homepage_highlights` | 6 | “The night” highlight tiles (max 8 per event). |
| 8 | CMS | `announcement_categories` | 6 | Announcement categories used for the public filter. |
| 9 | CMS | `announcements` | 8 | News posts (Admin · CMS · Announcements and Announcement editor). Body is Markdown. |
| 10 | CMS | `program_items` | 7 | Event-day program timeline (Admin · CMS · Program). Staff set live status on event day; the public Program page updates live. |
| 11 | CMS | `sponsor_tiers` | 3 | Sponsor tiers. |
| 12 | CMS | `sponsors` | 12 | Sponsors with logo and links (Admin · CMS · Sponsors). |
| 13 | CMS | `faq_topics` | 9 | FAQ topics used for the public topic filter. |
| 14 | CMS | `faqs` | 11 | Questions and answers (Admin · CMS · FAQs). |
| 15 | CMS | `gallery_albums` | 3 | Photo albums, shown after the event (Admin · CMS · Gallery). |
| 16 | CMS | `gallery_photos` | 11 | Photos in an album. Files live in Supabase Storage; image_path is the object path. |
| 17 | Registration | `batches` | 11 | Graduating batches (Admin · Registrants · Batches). Seed has only the batches seen in the design; add the rest of the 71 active batches. |
| 18 | Registration | `registration_types` | 4 | Ticket types and pricing (Register · Step 3 “How are you coming?”). |
| 19 | Registration | `registrants` | 9 | One alumnus registration for an event (Register steps 1–6, Admin · Registrants). payment_status is a summary column; the payment submissions table belongs to the Payments module and is not part of this package. |
| 20 | Registration | `guests` | 13 | Guests registered under an alumnus (Register · Step 4, Admin · Registrants · Guests). |
| 21 | Registration | `registrant_notes` | 1 | Internal notes on a registrant, visible to admins only. |
| 22 | Attendance | `checkin_gates` | 2 | Entry points where check-in happens. |
| 23 | Attendance | `checkin_devices` | 3 | Tablets running the check-in app (Admin · Check-In Station · Live monitor). The app can work offline and sync later. |
| 24 | Attendance | `check_ins` | 15 | Attendance log: one row per person admitted (the alumnus, or one of their guests). guest_id is empty for the alumnus. Feeds the Live monitor, Attendance list and Attendance report. |
| 25 | Payments | `registration_settings` | 1 | Registration window and rules (Admin · System Settings · Registration). One row per event. |
| 26 | Payments | `payment_methods` | 4 | Accepted payment methods shown on Register · Step 5 (Admin · System Settings · Registration). |
| 27 | Payments | `payments` | 8 | Payment submissions, one per attempt; a rejected payment stays in the history and the registrant submits a new one (Register · Step 5, Admin · Payments, My registration). The latest row sets registrants.payment_status. |
| 28 | Raffle | `raffle_sessions` | 1 | A draw session and its eligibility rules (Admin · Raffle Control · Draw session). |
| 29 | Raffle | `raffle_prizes` | 5 | Prizes, drawn in draw_order (Admin · Raffle Control · Prizes). Drawn counts come from v_raffle_prize_progress. |
| 30 | Raffle | `raffle_draws` | 7 | Draw history, one row per pick (operator console, Reports · Raffle). A redraw keeps the old row marked redrawn and adds a new one that points back to it. |
| 31 | System | `audit_logs` | 7 | Read-only record of admin actions (Admin · System Settings · Audit log). Insert-only. |

## Views
- **Attendance:** `v_attendance_summary`, `v_attendance_list`, `v_attendance_by_batch`, `v_checkins_by_hour`, `v_checkins_by_gate`
- **Payments:** `v_payment_queue` (expected vs paid, short by), `v_payments_by_status`, `v_payments_by_method`
- **Raffle:** `v_raffle_eligible_pool` (who can still win, per the session's rules), `v_raffle_prize_progress` (drawn / remaining), `v_raffle_draw_history`

## Rules built into the database
- A person can be checked in only once; overrides and manual check-ins need a reason.
- A rejected payment needs a reason. The newest payment sets `registrants.payment_status`, and a verified payment confirms a pending registration (trigger).
- One prize per person in a raffle session; a redrawn pick keeps its row, needs a reason, and doesn't count as a win.
- Access follows the Roles matrix (`role_permissions`). The public can read published CMS content, payment methods, registration settings and prizes, nothing personal.

## Notes
- Sample emails use example.com / example.org. Replace them with real ones.
- `batches` only has the 11 batch years that appear in the design; add the rest.
- Sample announcement dates are in 2027, so the public policy hides them until then.
- The public registration form, payment upload and My Registration write through the functions in `05_frontend_api.sql`, never by direct inserts. Registering with a batch year that isn't in `batches` adds it.
- The raffle draw itself (picking a random row from `v_raffle_eligible_pool`) belongs in an Edge Function or RPC so the pick can't be influenced from the browser.
