# SPCT portal v2 — progress

Branches `main` and `v2` (v2 merged into `main` on 2026-12-22). Implements the SPCT Claude Development Kit v2 (revision 2). The last v1 (paid registration) commit is `e178588`.

## Status

**Milestone A — registration to gate: built and rehearsed locally; cloud run pending.**
The domain API, its database rules, the public registration, My Registration and the staff screens are complete for milestone A. The API passes its acceptance tests on the kit's migration in PGlite (real Postgres in WebAssembly), and the whole flow was walked in a browser against the local rehearsal. Nothing is deployed; no real email is sent; payments stay off.

Checks on 2026-12-17: `npx eslint .` clean; `npx vitest run` 18 files, 117 tests pass (30 of them the API in `server/`); `npm run build` passes (only the bundle-size warning).

**Milestone B — fundraising: built and rehearsed locally; cloud run pending.**
Products, sizes and bundles, reservations, offline collection (cash, GCash, bank transfer: recorded by staff, never charged online), pickup with partial releases, returns, payment reversal, stock adjustment, the stock ledger and the daily cash worksheet. 18 acceptance tests in `server/tests/milestone-b.test.ts` pass (48 API tests in all). The public shop, bag, registration step and My Registration orders, and the staff Merchandise page were walked in a browser against the local rehearsal, including the kit's ₱5,000 Complete-bundle example.

Checks on 2026-12-18: `npx eslint .` clean; `npx vitest run` 21 files, 149 tests pass; `npm run build` passes (only the bundle-size warning).

**Milestone C — raffle, operations and monitor: built and rehearsed locally; cloud run pending.**
Prizes, draws on the server under an event-wide draw lock, stored eligibility pools and rules, claims and redraws; the live event monitor with a separately paired venue display; event-day station status, the eight opening checks, incidents with history and shift notes. 20 acceptance tests in `server/tests/milestone-c.test.ts` pass (68 API tests in all, 2026-12-19). Offline work (v29's outage drill, backup roster and arrival import) stays deferred, as the acceptance plan says. The Raffle, Live event monitor, venue display and Event day screens were walked in a browser against the local rehearsal (pairing in a separate browser profile, hold, resume, revoke, code expiry, the stale warning, a 412 from a second operator, draws, redraws with and without a replacement, claims).

Checks on 2026-12-19: `npx eslint .` clean; `npx vitest run` 26 files, 195 tests pass; `npm run build` passes (only the bundle-size warning).

**Milestone D — CMS, email and reporting: built and rehearsed locally; cloud run pending.**
Website content with revisions, scheduling, expiry, archive and previews; message templates, campaigns with a reviewed and approved audience, personalized copies sent by an outbox worker, cancellation, provider callbacks and the delivery log; the 30 reports with screen totals, CSV exports rendered by the worker, and the activity log. The public Home, Announcements, Program, Sponsors, FAQs and a new Contact page now read the published content. 11 acceptance tests in `server/tests/milestone-d.test.ts` pass (79 API tests in all). Walked in a browser against a fresh local rehearsal: the public pages at desktop and phone widths, publishing an announcement from the editor (on the site at once), a refused `javascript:` link, a reviewed and approved email to one batch sent by the dev worker and shown in the delivery log, and a CSV export downloaded from Reports.

Checks on 2026-12-21: `npx eslint .` clean; `npx vitest run` 32 files, 241 tests pass; `npm run build` passes (only the bundle-size warning).

**Milestone E — hardening and ownership review: done locally; the organizer confirmations and every external step remain.**
User management (invite, roles, lock/disable/reactivate, sessions, the read-only role matrix and security rules), My profile, Event settings with one reviewed save, the Activity log, and name correction / cancel / restore in a person's record. A real-PostgreSQL suite (embedded Postgres 17, separate connections, barrier for races) with races, worker retries, rollback, pagination, event scoping under load, a 2,000-person / 10-desk rehearsal and a full local event day with separate desk roles. Production-safety tests, an accessibility audit script, and the operations guide, deployment checklist, rollback procedure and organizer confirmation list in `docs/`. Nothing deployed, no email sent, no DNS touched: each needs the organizer's explicit approval (`docs/Deployment-checklist.md`).

Checks on 2026-12-22: `npx tsc -b` and `npx eslint .` clean; `npx vitest run` 36 files, 274 tests pass; `npm run test:pg` 10 files, 117 tests pass (the API suite again on real Postgres, 15 races, the load rehearsal and the event rehearsal); `npm run build` passes (only the bundle-size warning).

## Screens (milestone A)

Public (the approved "Maroon Fiesta" design kept):
- **Register** (`/spct/alumni/register/…`): Your details → Classmates (add one by one, or paste a list with a preview and per-row errors; limit 10) → Review (Admission: Free, the authorization checkbox, optional news) → Passes (enter the emailed code, then one QR pass per attendee, download each or print all). The Merchandise step comes with milestone B. Server field errors land on the field or classmate row they belong to; a retried submission reuses its Idempotency-Key.
- **My Registration**: reference + email → code → the group: attendees with status (active / waiting for a quick check / cancelled), show pass, add classmate, cancel attendance with a reason, print all, sign out.
- **Batches**: registered and checked-in counts per graduation year, never names.
- In the local rehearsal a "Rehearsal only" box shows the captured email, so the code can be read without real mail.

Staff (admin design kept; sections shown by permission, every action re-checked on the server):
- **Sign-in**: Supabase email sign-in, then TOTP enrolment or challenge (aal2), then the API login; in the local rehearsal, one "Sign in as rehearsal administrator" button instead.
- **Dashboard**: registered, groups, checked in (with %), waiting for review, cancelled; registrations by source.
- **Registrations**: All (search, batch and status filters, sorting, paging; details drawer with attendance history, reissue pass, undo check-in; staff-entered registration) and Duplicates (mark as different people with a reason; merge shown as not available yet).
- **Batches**: totals per year.
- **Check-in**: Station (station picker, scan input that keeps focus, find by name with an ID check before admitting, walk-in form) and Arrivals (recent arrivals, undo with a reason).

v1 admin pages and the v1 header notifications/event selector/search are unrouted on this branch; their files remain.

## Screens (milestone B)

Public:
- **Merch** (`/spct/alumni/merchandise`): "Homecoming merchandise", filters All / Bundles / Apparel / Accessories, product cards with the kit's own product photos (extracted from the reference page, cropped the same way), a details dialog with a size choice for each part that has sizes, and **My bag** (kept for the browser session; clear with undo). Without open sales the catalog shows with "Reservations open soon".
- **Register** now has five steps: Your details → Classmates → **Merchandise** ("Skip this step to attend for free…"; add items per attending person, or copy the bag to the first attendee) → Review (with a Merchandise section) → Passes. After the emailed code, one order per person is reserved and shown as "Reserved · ORD-… · ₱… · Unpaid"; a person still waiting for a quick check, or a refused order (price changed, sold out), gets a message and a link to My Registration, and never blocks the passes.
- **My Registration**: a Merchandise section with each order's status (unpaid/paid, ready, partly claimed, claimed, with released counts per part), "Add merchandise" while sales are open, and the note that the committee records payment in person.

Staff — **Merchandise** (shown with orders, stock, own or all), as in v29: metric cards, a "Petrean pass" strip that finds a person's orders from a scanned pass, and tabs **Orders** (search, filters, paging, new order with a buyer search and a size per part, order drawer with payment and handover evidence, record payment, cancel, reverse, mark ready, release, undo last release, receipt), **Products** (add item, edit price/listing/sizes), **Inventory** (on hand, reserved, released, available, low and "check" flags, adjust with a reason), **Collections** (daily reconciliation per Manila day and cashier, count cash, payment register) and **Releasing**. The Dashboard shows merchandise counts to staff with `orders`.

## Screens (milestone C)

Staff:
- **Raffle** (`raffle`): cards (eligible with the rule, prizes left, winners, unclaimed), a notice while possible duplicates are held out, and tabs **Draw** (prize, winners this round, confirm, then a full-screen presentation with a 3-2-1 countdown — skipped under reduced motion — and replay of the stored result), **Prizes** (add, edit, pause/resume), **Winners & claiming** (claim after checking the pass; redraw with a reason; award details with who and when), **Draw history** (RF-001… with the frozen rules) and **Eligibility** (batch and registration source filters for future draws, with a live count).
- **Live event monitor** (`monitor`): live counts, the audience preview with exactly what the venue sees, previous / rotation / next / holding screen and the six slides, the display controls (seconds per slide, now on stage, up next, announcement, winners' names on or off), **Venue screens** (pair a screen with a one-time code, status and last refresh, a "Not refreshing" warning, disconnect), latest check-ins and attendance by batch.
- **Event day** (`operations`): tabs **Overview** (seven stations with lead and reported status, the event desk links, open incidents), **Readiness** (the eight opening checks with who and when), **Incidents** (register and the log/update dialog with the full history) and **Handover** (shift summary, audited download, shift notes, contingency guide).

Public:
- **Venue display** (`/spct/alumni/display`, outside the site layout): enter the code from the monitor once; then the slides on a 16:9 canvas that fits any screen, refreshed every 10 seconds, rotating from the server's clock. Held: the holding screen only. Switched off: "The display is paused". A lost connection keeps the last slide with "Connection lost · Showing data from …"; a disconnected or expired pairing returns to the code entry.

## Screens (milestone D)

Staff:
- **Website content** (`content`): one page, the section in `?section=` (Homepage, Announcements, Program, Sponsors, Merchandise, FAQs, Gallery, Committee, Contact, SEO & sharing); counts by state (a card lists that state across sections); entries in website order with what is live, scheduled or waiting; an editor with the section's fields, a Markdown toolbar and a live preview; publish now or at a Philippine time with an optional end; move up/down; archive with a reason; version history with preview, publish and "Restore as draft"; a preview of one revision at desktop or phone width (the homepage as its hero, sharing as a social card).
- **Communications** (`communication`): tabs **Compose** (template, audience and batch or one person, QR pass for personal templates only, send on approval or at a set time, token chips; save draft, then review), **Messages** (status filter, details, edit or discard a draft, cancel a scheduled or sending message with a reason), **Delivery log** and **Templates** (edit the seven templates). The review dialog shows who gets a copy, who doesn't and why, and one personalized copy; approving names that review, and a changed audience reloads it. Lists refresh every 5 seconds while copies are still going out.
- **Reports** (`reports`; the administration reports also need `logs`): the area and report in the address with every filter, so a report can be linked; area cards and bar charts; Manila day range, batch, search and status filters; a server-paged, sortable table with totals; Export CSV (waits for the worker, downloads, says how long the file lasts) and a print preview.

Public:
- **Home, Announcements and article, Program, Sponsors, FAQs** read `GET /public/content` (no longer the v1 mock). Announcement addresses are the title plus the first 8 characters of the id; Program marks "now" and "done" from the clock; the homepage entry supplies the hero lines, tag and button and hides the parts it lists. **Contact** is built from the contact and committee sections. The Homecoming page and the register side panel still read the v1 site data (they need a registration close date and contact email that `/public` doesn't have yet).

## Screens (milestone E)

Staff:
- **User management** (`users`; only super administrators hold `users` and `settings`): cards (committee users, roles, signed-in sessions, locked) and tabs **Users** (search, state and role filters, server sorting and paging, phone cards; a person's record with their roles here, give a role (a batch coordinator also needs the batch), remove a role, lock / disable / reactivate with a reason; your own account can't be changed), **Roles & permissions** (the role templates as a read-only matrix, cards on a phone), **Sessions** (staff sign-ins, active / idle / expired / ended; end one, and ending your own signs this browser out) and **Security** (the sign-in and session rules as enforced, read-only). **Invite user** adds the team record and a role and says plainly that no email went out: the same address is invited in Supabase Auth, and the first sign-in links the two.
- **My profile** (user menu): display name (the sign-in email is shown and checked, never changed here), roles and permissions in this event, recent sign-ins and open sessions.
- **Event settings** (`settings`): tabs **Control panel** (the six switches and the event state, with what is open right now and why), **General** (name, venue, date and start time, "time not announced", host batch name, theme, slogan; graduation years, host batch and zone shown read-only), **Registration** (window, classmate limit, consent version), **Merchandise** (order window, payment methods, low-stock mark) and **Raffle** (check-in required, repeat winners). Edits on every tab are kept together and saved once through **Review changes** (each change old → new), against the version you opened; a second editor's save gives "changed since you opened it" with a reload.
- **Activity log** (`logs`): every recorded action with who, when (Manila), record and reason; day range and search, server sorting and paging; **Export from Reports** carries the filters to the activity-log report.
- **Registrations → a person's record**: **Correct name**, **Cancel registration** (refused after check-in, with the reason why) and **Restore registration** (inside the classmate limit, with a new pass), each with a reason where it changes attendance, If-Match on the version opened, field errors on the field, and focus returned to the button that opened the dialog.

## Stack mapping (kit → this repository)

The kit allows keeping an existing stack "where practical" with the mapping documented. Decided with the organizer's developer on 2026-12-17:

| Kit recommends | Here | Why |
|---|---|---|
| Next.js App Router on Vercel | The existing Vite + React 19 + Ant Design SPA on Vercel | The approved public design and admin already exist in it. |
| Next.js route handlers as the same-origin gateway | `api/v1/[...path].ts` (Vercel Node function) running `server/gateway/gateway.ts`; the same handler behind Vite in development (`server/dev/local.ts`) | Same responsibilities: guest session, CSRF, origin and size checks, HttpOnly cookies, signed forwarding. No business rules. |
| Supabase Edge Function for the domain API | `supabase/functions/spct-api/index.ts` (Deno), logic in `supabase/functions/_shared/spct/` (plain TypeScript, WebCrypto, no Deno-only APIs) | The same code runs in Node for tests and local development. |
| Local Supabase (Docker) | A separate cloud Supabase project for development, synthetic data only (explicitly approved); plus PGlite for tests and offline rehearsal | No Docker, Supabase CLI, Python or psql on the development machine. |
| SSR first response sets the CSRF token | `GET /api/v1/session` sets the guest cookie and returns the CSRF token | A static SPA has no server-rendered first response. |
| One `spct_session` cookie | `spct_session` (organizer) and `spct_staff` (staff), both HttpOnly, SameSite=Strict, Path=/api | A staff member who is also a registrant keeps both sessions apart. |

## Security model as built

- All tables stay in `spct_private` (the kit's migration, unchanged in `supabase/migrations/20261216000100_spct.sql`). The browser never talks to the database or the Edge Function; the publishable key only serves staff sign-in.
- Gateway → Edge: HMAC-SHA256 envelope over method, route, timestamp, nonce, request id, body digest and caller context. ±60 s window; nonces are single-use (stored in `requests`). Unsigned, forged, tampered and stale requests get 401. The function is deployed with `--no-verify-jwt`; the envelope is its authentication.
- Each transaction: `SET LOCAL ROLE spct_runtime` → `resolve_event(slug)` → `set_config('spct.event_id', …, true)`; every query schema-qualified and parameterised; RLS limits rows to the event; handlers then check permissions from `assignments` + `role_permissions`, re-read on every request.
- Contact email/phone and pass tokens are AES-256-GCM encrypted with key versions, bound to event/table/row/column; equality lookups use HMAC digests (`email_key`, `token_hash`, session and code hashes).
- Staff: Supabase Auth JWT verified (signature via JWKS, issuer, audience, expiry) and `aal2` required before a session is issued; roles come only from the database; an invited row links to the login by email once.
- Organizers: reference + email → single-use 6-digit code (10 min, 5 tries, 1 per minute, 3 per 15 min per group), same response whether or not the group exists.
- Idempotency-Key on every write, scoped to event, verb, route and actor; identical retry returns the stored result; changed body → 422. Verify and login never replay a session.

## Completed scenarios (automated, `npx vitest run server`)

30 tests, all passing (2026-12-17):
- 80 graduation years; 1947 and 2028 refused; 1948 and 2027 accepted.
- Self only, self plus classmates, classmates only (the Workflows.md example: 1 group, 2 attendees, 2 passes, 0 admissions, no invoice).
- Empty submission and more than 10 classmates refused; accents, compound surnames and suffixes kept; unknown fields refused.
- Retried submission returns the same reference; same key with a changed body refused.
- Similar name → review, no pass, nothing about the other record disclosed.
- Draft event refuses registration.
- Code request answers identically for unknown groups; a throttled repeat still returns a fresh id that works with the code already emailed, with wrong tries counted on that one code; wrong, expired and used codes refused; locked after five wrong tries; logout ends access; organizer sees only their group (another group's attendee → 404); classmate limit enforced on later additions.
- Pass reissue invalidates the old QR without changing headcount.
- Two gates scanning one pass: one admission, the second gets the original arrival; void with reason, readmit, history kept, batch present counts once.
- Walk-in with no email, registered and admitted in one transaction; a likely duplicate walk-in is not admitted until marked distinct.
- MFA required; unknown accounts refused; invited account linked on first login; permissions enforced server-side; contact details masked without `contact`; batch coordinator limited to their year and to names; a second event's ids and sessions don't work in the first; replayed envelopes refused.
- Gateway: CSRF and origin required for writes; cookies HttpOnly/Secure/SameSite=Strict; logout clears; oversized bodies refused before forwarding.

## Completed scenarios, milestone B (`server/tests/milestone-b.test.ts`)

18 tests, all passing (2026-12-18). After every step the test checks that each SKU's on-hand and reserved equal the sum of its stock movements, that reserved equals what open orders still hold, and that nothing went negative.
- All 12 catalog entries listed at their own prices; bundles resolved on the server (Complete = cap, T-shirt, sports tumbler, tote, golf umbrella); the public catalog shows availability, never counts. Each entry reserved once, one variant per part, a bundle at its own price (₱5,000, not the ₱5,500 retail sum).
- The last medium shirt, wanted by a Complete bundle and a single tee: whichever comes first gets it, the other is refused with `out_of_stock`, and the refused bundle takes no cap, tumbler, tote or umbrella.
- Refused: quantity zero, hidden products, a size given for the wrong part, the same line twice, a stale quote (`price_changed`), an inactive owner, an organizer ordering for another group, orders while sales are closed.
- The Workflows.md example: Complete with a medium shirt, ₱5,000 cash → one collection; everything but the umbrella handed over → partial; the umbrella → claimed; collections unchanged; who received the money and who released each handover, with times, on the order and in the audit log.
- Exactly one full payment: partial and excess amounts, a second payment, a cancelled order, a missing transfer reference, a reused reference (normalized: "gc 1234-5678" = "GC12345678") and a method the event hasn't enabled are refused. A stale version gets 412, a missing one 428.
- Reversal needs the `reverse` permission, a reason and zero released units (a cashier gets 403; with a release outstanding, `items_released`). Handover then reversal and reversal then handover each leave one consistent result; the reversed payment and the undone release stay on record; goods stay reserved for the unpaid order.
- Partial pickup, full claim, return of the latest handover (stock back to on-hand and reserved), re-release; repeated components in one handover are added together before the limit check.
- Cash worksheet per cashier and Manila business day: expected cash = cash taken minus cash reversals posted that day; a count that differs needs a note; corrections are new counts, all kept; a cashier sees only their own collections, an auditor sees all.
- Stock adjustments need a reason and can't go below what is reserved; only `stock` holders change prices (an attendance operator and a cashier get 403); placed orders keep their price snapshot. A new product is hidden until listed. Another event's order and stock ids answer 404.

## Completed scenarios, milestone C (`server/tests/milestone-c.test.ts`)

20 tests, all passing (2026-12-19).
- Eligibility: only active, checked-in people (the default rule) outside unresolved duplicate pairs, each winning once unless repeat wins are on. The eligible pool (ids only) and the rules are stored with the draw before anything is shown; the draw is audited with its winners.
- One prize left, two raffle desks draw: one award commits, the other gets `prize_exhausted`. A retried draw (same Idempotency-Key) returns the same draw and winners and draws nothing new. Asking for more winners than are left is refused before drawing; at most five per round.
- Redraw needs a reason, an open award and its version (428/412 otherwise). The absent winner is excluded, even with repeat wins on; the original is voided with reason, staff and time and the replacement is drawn in the same transaction; both stay in history (RF-001 and RF-002) and the prize count is unchanged. With nobody else eligible, `no_eligible` and nothing changes.
- Replay: reading a stored draw returns the same winners every time, never draws, and shows a redrawn result with its replacement.
- A later rule change (check-in no longer required, repeat wins on, another batch filter) leaves the earlier draw's stored rules and pool byte-for-byte unchanged.
- A claim records staff and time once; a second claim, a claim on a redrawn result and a redraw of a claimed prize are refused.
- Only `raffle` holders see or change prizes and draws; the draw switch, paused prizes and "quantity below awards" are enforced; another event's prize, draw and award ids answer 404.
- Display pairing: a one-time code (stored as a keyed hash, valid 10 minutes, single use) buys a display-only grant (an HttpOnly cookie, 1–24 hours). Expired, used and unknown codes get one answer. Expiry and revocation end the screen's access on its next refresh (401 and the cookie cleared). A staff session is not a display grant.
- The display projection has counts, the program, the notice, the latest round's prize, sponsor and winners' batches; names only when the operator turns them on; never email, phone, tokens, ids or orders. Holding shows the holding screen and nothing else; resuming restores the scene. Every control needs the display state's version (428/412).
- Stale-data warning: the monitor marks a paired screen stale after 60 s without a refresh, and clears it when the screen calls again. With the display switched off, no new codes are issued and paired screens get a closed screen.
- Event day: station status changes need the station's version and stay as history; the eight checks are confirmed and reopened with who and when; every incident save carries a note, and the audit keeps the earlier values through to resolution; shift notes and station updates can't be edited; the downloaded shift summary is audited; only `operations` holders see event day.

## Completed scenarios, milestone D (`server/tests/milestone-d.test.ts`)

11 tests, all passing (2026-12-19). The worker is run by hand with the test clock, exactly as Supabase Cron would call it.
- Announcement expiry: a scheduled announcement is hidden before its time, shown from its time and hidden after its end — on the public site at once, whether or not the worker has run; the worker then records it as live and later retired. Restoring makes a new draft revision; archiving needs a reason, takes it off the site and keeps every revision; the audit has each step.
- Rich text is sanitized on the server into one canonical Markdown form: `javascript:`, `http:` and `//host` links are refused, control characters and stray `**` removed, lists renumbered. A preview shows one revision in place without publishing it. One homepage (never archived); stale and missing versions get 412/428; only `content` holders edit.
- Reordering with an unchanged payload moves the entry without a new revision; pinned announcements stay first.
- Campaign review: per-person reasons (duplicate review, shared email for a pass, no consent to news, suppressed address…), a personalized sample, and an approval tied to the reviewed audience's digest — someone registering in between gives 409 `audience_changed`. The worker sends one personalized copy per person with that person's current pass, which admits them at the gate.
- An address changed after approval and before the scheduled time: that person is skipped ("Contact changed"), never sent to the old address.
- Cancellation stops every queued copy (nothing is sent later); a sent message can't be cancelled (`already_sent`).
- Retry after a worker crash: a lapsed lease is picked up once; a copy the provider accepted before the worker died is found by its custom id and recorded, not sent again; a provider that keeps failing is retried with growing delays and marked failed after five attempts.
- Duplicate provider callbacks are recorded once (no addresses stored); a hard bounce marks the delivery and suppresses the address for later campaigns.
- All 30 reports on a fixture either side of midnight in Manila (23:30 on 15 May and 00:30 on 16 May): day filters put each record on its Manila day; the payment register excludes the reversed payment; reversals count on their own day; daily net equals the standing ledger (payments not reversed); for every report the screen, the CSV export's rows and its total row agree.
- Exports: a filtered export says which filters it used, who generated it and when (Manila time), and escapes spreadsheet formulas. Another person's export is not found; access removed before rendering → refused, before download → 403; after 15 minutes the file is gone (410) and the worker deletes it. Reports need `reports`, the administration reports also `logs`.
- No names, emails, phones or references in `/public`, `/public/batches`, `/public/content` or `/public/products`.

## Completed scenarios, milestone E

`server/tests/milestone-e.test.ts` (10 tests; PGlite, and real Postgres under `npm run test:pg`):
- Invite → first sign-in links the login and makes the account active → give and remove roles → lock ends that person's sessions at once; reactivating someone who never signed in returns them to invited. Stale or missing versions get 412/428; a reason is required.
- The event never loses its last person who can manage users or settings (removing the role, locking, disabling); nobody changes their own account; roles that carry `users` or `settings` are given and removed only by someone with `settings`; a person who also works in another event is changed only by someone who manages that event too.
- Sessions: staff sessions only (organizer sessions never listed), active / idle / expired / ended, ending one signs that browser out.
- My profile changes the display name only; the email must be the sign-in address.
- Settings: only what is sent changes, against the event version; every key validated (windows end after they start, limits in range, at least one payment method); draft can't come back; no version bump for a no-op.
- Corrections: a name fixed against the version (field errors named after the body's keys); a new match opens a duplicate review and keeps the pass; cancel refused after check-in; restore inside the classmate limit with a new pass; cancelling one side of a likely duplicate releases the other with a pass; a batch coordinator's summary carries the status and version a correction needs, and nothing else.
- Assignments, sessions and settings stay inside their event.

`server/tests/production-safety.test.ts` (11 tests): the configuration fails closed; the Edge entries load the production configuration with the JSON-safe driver types; the Vercel gateway sets secure cookies and has no rehearsal; nothing reachable from a production entry imports the rehearsal, synthetic data, PGlite or dev tools; `/dev` routes answer 404 in production; no impersonation or "view as" routes exist; a cashier can't widen their own access; no secret is in a `VITE_` variable or in `src`; no migration inserts people.

**Real PostgreSQL** (`npm run test:pg`; `server/pg/`): `cluster.ts` starts an embedded Postgres 17 (UTF8, `--locale=C`, in `.tmp/pg-real-<pid>`, removed afterwards), loads a stand-in for Supabase's roles and `auth.users` and every migration into a template, and each test file gets its own database from it. Races open separate connections and meet at a barrier before committing:
- two gates on one pass; two browsers adding the 10th and 11th classmate; two cashiers and the last shirt; a handover against a payment reversal; two raffle desks and the last prize; a triple tap of one submission; two administrators removing each other; two settings editors on one version; one campaign approved twice; three workers claiming at once, plus a draft campaign left alone;
- rollback: a failure before COMMIT leaves no group, audit or mail job, and the same Idempotency-Key works again;
- pagination: every person exactly once on each page under each sort, ties included; two events registering and scanning at once never see each other's rows.

Found and fixed by this suite (PGlite had hidden them):
- postgres.js serialised already-stringified JSON a second time into `json`/`jsonb`, storing quoted strings (idempotent replays broke). Every production connection now passes `PG_TYPES` from `db.ts`.
- Two deadlocks: every insert holds KEY SHARE on the event row through its foreign key, so the settings save now takes `FOR NO KEY UPDATE`; and the role lock is taken before reading the caller's staff session.
- An unanalysed table made the monitor snapshot take over a second (nested loops). Migration `event_day_statistics` makes autovacuum analyse the event-day tables after small changes; `docs/Operations.md` also says to `ANALYZE` after imports.

**Load rehearsal** (`server/pg/load.pg.ts`, synthetic: 1,000 groups = 2,000 people registered by 10 clients, then 10 gate desks scanning every pass in random order plus 3 % repeats while the monitor, dashboard and desk search poll; in-process, no network; written to `.tmp/load-rehearsal.json`). 2026-12-22, no errors:

| Operation | p50 | p95 | p99 |
|---|---|---|---|
| Register (contact + 1 classmate) | 51 ms | 82 ms | 156 ms |
| Gate scan | 26 ms | 37 ms | 50 ms |
| Desk search | 35 ms | 54 ms | 54 ms |
| Monitor snapshot (under load) | 44 ms | 54 ms | 54 ms |
| Dashboard (under load) | 31 ms | 62 ms | 62 ms |

About 22,000 scans and 11,000 registrations a minute on this machine. These are server-side numbers only; the network, the gateway and Supabase's pooler come on top, so capacity targets wait for a cloud run and the organizers' expected attendance and peak scan rate (`docs/Organizer-confirmations.md`).

**Event rehearsal** (`npm run rehearse:event`, `server/pg/event-rehearsal.pg.ts`): one whole local day on real Postgres with separate accounts onboarded through the API for registration, gate, cashier, releasing, raffle, content and audit: publishing content, registrations and a walk-in, a correction, cancel and restore, gate scans and an undo, an order with payment, cash count and release, a draw and claim, a campaign sent by the worker, eight refusals of out-of-role actions, the auditor seeing masked contacts, then the activity trail and the money and stock reconciled.

**Accessibility** (`node scripts/a11y-audit.mjs http://localhost:<port>` against a local rehearsal started from `C:\Git\public\spct-web`; writes `.tmp/a11y/`): every staff page (38) and public page (11) at 320, 390, 820 and 1366 px with axe-core's WCAG 2.0/2.1/2.2 A and AA rules, sideways scrolling, a Tab pass checking a visible focus indicator, and samples under reduced motion, forced colours and `prefers-contrast: more`. First run: 172 of 196 views with axe violations; second run, after the fixes: 5. Fixed:
- names that didn't contain their visible text: the header buttons, the brand link, the report bars, "Add to bag", "End session";
- missing focus indicators: rail, page tabs, sortable headers, name links;
- contrast: empty tables, the switches' "Off", the silver sponsor ribbon, the register stepper;
- a required radio group with no role, and the countdown's list semantics;
- the register heading running off a 320 px screen;
- the staff app now follows the system's "increase contrast" setting.

The last of these fixes (the four remaining names, the header and link focus rings, the ribbon) were checked by type-check, lint and tests but not by a third full audit run.

Left as findings:
- The dashboard's scroll area at phone width has nothing focusable. Edge and Chrome since version 130 make such areas keyboard-focusable themselves.
- Ant Design copies `aria-required` onto the Select wrapper as well as its combobox. The audit lists it apart.
- AntD's loading spinner keeps turning under reduced motion.
- The script's 24 px target check is stricter than WCAG 2.2: axe's `target-size` rule, with its spacing exception, passes every page. Flagged are inline links in notices, InputNumber steppers and switches.

Still for a person, as the acceptance plan says: a complete check-in and payment flow with a screen reader, browser zoom, and reading order.

## Not yet verified (commands not run)

- **Concurrency on Supabase itself.** The two-connection races now run on a real local Postgres 17 (`npm run test:pg`); repeating them through Supabase's pooler and the deployed functions needs the cloud project.
- **`tests/supabase.sql`, `tests/check.py`, `tests/contract.py`** from the kit: need psql/Python, not installed.
- **Edge Function deploy and the Vercel function**: written, not deployed (no authorization yet). `spct-api/index.ts` is type-checked only through its shared modules; its `npm:` imports are Deno-only.
- **The worker function** `supabase/functions/spct-worker/index.ts` (POST `/run` for Supabase Cron with `Authorization: Bearer $SPCT_WORKER_SECRET`; POST `/callbacks/mailjet` with Basic `spct:$SPCT_CALLBACK_SECRET`; both secrets at least 32 characters; `SPCT_WORKER_EVENTS` lists the event slugs): written, not deployed, not scheduled. Locally the dev server runs the same worker every 3 seconds. Mailjet itself is not connected: mail stays `capture`.
- **Supabase pooler with the custom `spct_api` login**: expected to work (Supavisor accepts database roles), untested.

## Local start and reset

```sh
npm install
npm run dev            # http://localhost:5173/spct/alumni/ — local PGlite rehearsal when no env is set
npx vitest run server  # the API acceptance tests
```

The rehearsal keeps its database in `.tmp/pglite` and its generated keys in `.tmp/dev-keys.json` (git-ignored). It opens the event, adds a rehearsal administrator and 60 synthetic registrations. Captured emails (the access codes) show in the app's "Rehearsal only" box. Reset: stop the dev server, delete `.tmp/pglite` and `.tmp/dev-keys.json`. Only one dev server may open a rehearsal database: a second one needs its own, e.g. `SPCT_PGLITE_DIR=.tmp/pglite-c`. Stop the dev server with Ctrl+C rather than killing it, or the database can be left unreadable (then move the folder aside and start again).

## Cloud development project (pending: needs the project)

1. Create a new, separate Supabase project (not the v1 one). Authentication → turn off public sign-ups, turn on TOTP MFA.
2. `.env.development.local` (git-ignored) holds this project's settings: the server keys from `node scripts/spct-keys.ts` (already generated on the development machine), `VITE_SUPABASE_URL` and `SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable), `SPCT_OWNER_URL` (session pooler, port 5432, user `postgres.<ref>`; setup scripts only), `SPCT_POOL_URL=postgresql://spct_api.<ref>:<SPCT_API_DB_PASSWORD>@<pooler-host>:6543/postgres`, `SPCT_MAIL_MODE=capture`, `SPCT_DEV_TOOLS=true`.
3. `node --env-file=.env.development.local scripts/spct-setup.ts check` (read-only), then `… apply`: every file in `supabase/migrations/` in name order, each once, recorded in `supabase_migrations.schema_migrations` like the Supabase CLI; then the `spct_api` login (NOINHERIT, member of `spct_runtime` only) with `SPCT_API_DB_PASSWORD`. It refuses a database without `auth.users`, or one where the schema exists but no migration is recorded. (`supabase/setup/runtime_login.sql` is the manual alternative.)
4. `node --env-file=.env.development.local scripts/spct-admin.ts invite you@example.org "Your Name"`, then invite the same email under Authentication → Users. `… spct-admin.ts rehearsal on` opens the event for a rehearsal.
5. `npm run dev` now uses the cloud database (Edge code in-process). Deploying the Edge Function (`npx supabase functions deploy spct-api --no-verify-jwt`, secrets via `npx supabase secrets set`) and Vercel needs separate approval.

## Design deviations

- Registration has four steps for now: the reference's Merchandise step belongs to milestone B.
- Passes are shown after the emailed code is entered (the kit's "require email verification before revealing passes"), not straight after submitting.
- Duplicate merge is not built: staff can mark a pair distinct; "merge" answers 501 rather than half-merging.
- Contact edits (`editMyContact`) are not built: changing the email needs verification of the new address first.
- Access codes: our migration `challenge_aliases` lets a throttled code request return a fresh id that resolves to the group's latest usable code (the kit's throttle otherwise returned an id no code could match). The registration page also waits 60 s before offering a new code.
- Milestone B API additions beyond openapi.yaml, each marked in `router.ts`: `GET /orders/buyers` (find a buyer by name or reference without registration access), `POST /orders/lookup` (a scanned pass at the merchandise desk), `GET /products` (hidden products and exact stock for staff), `GET /collections/summary` (the daily worksheet; the contract's Page has no room for totals). `POST /cash-counts` also takes an optional `cashierId` for staff with `all`.
- Settings added: `payment_methods` (missing = cash only), `sales_from`/`sales_until`, `low_stock` (default 5). The local rehearsal opens sales with all three methods, lists the catalog and records opening stock through the ledger.
- Orders placed during registration are reserved after the emailed code is entered (an order needs the organizer session), one per attendee. No reservation expiry until the committee chooses a policy.
- Milestone C API additions beyond openapi.yaml, each marked in `router.ts`: `GET /raffle/summary` (cards and the eligible count for chosen filters), `GET /draws/{id}` (replay), `GET /awards` (winners and claiming), `GET /operations/summary` and `GET /operations/{id}` (overview, shift summary, history), and the display pairing the kit asks to add to the contract: `POST /monitor/pairings`, `POST /monitor/pairings/{id}/revoke`, `POST /display/pair`, `GET /display`. Our migration `display_pairings` is the "dedicated pairing store".
- Awards have no version column: their state only moves one way (open → claimed or redrawn), so If-Match is 1 while open and 2 after. A station update (`POST /operations`, kind `station_update`) takes the station's version as If-Match. Eligibility filters (batch, registration source) travel with each draw request rather than being stored as event settings, which only `settings` holders may change.
- `require_checkin` counts as on unless it is explicitly false (drawing among absent people is the riskier default); the other switches stay closed when missing.
- Pairing a screen is not replayed through Idempotency-Key, like the sign-in exchanges: a stored reply would keep the grant. A screen whose answer was lost asks for a new code.
- Milestone C screens: v29's "Open LED window" (a popup from the staff browser) is replaced by pairing a separate screen, because a popup would show the projector through the staff session; "Audience view" stays as a labelled preview. Metric cards on the monitor don't change slides (that would be a hidden write). Left out: v29's "Simulate check-in", the raffle CSV export (reports are milestone D) and Event day's Recovery tab and outage drill (offline work is deferred); two contingency-guide entries were reworded so they don't point at it. The raffle's "Start draw" on the stage asks for a confirm first. Eligibility filters live in the raffle desk's browser tab (reset on reload); each draw still stores the filters it used. With repeat wins on, the redraw dialog's replacement count can be one higher than the real pool (the server excludes the absent winner).
- `POST /products` makes individual items only; bundles and their parts change by reviewed migration.
- Staff session expiry is noticed on the next profile check (for example when the window regains focus), not on every 401.
- Mail: only `capture` exists; `sandbox`/`live` refuse to send. The access code stays an immediate transactional message, sent after commit; campaign copies go through the outbox worker.
- Milestone D, content: bodies use the Markdown subset the public pages already read (paragraphs, `##` headings, lists, notes, bold, https/site/mailto links), stored in one canonical form; v29's text alignment is left out. No image uploads yet (signed uploads need the cloud project's Storage): sponsors, committee and gallery carry no images, and a gallery entry is a video link. No automatic drafts. No cache to invalidate (public reads go to the database through the API), so there is no cache-invalidation job. Expiry and schedules are decided from the clock on every read; the worker only brings the stored states into line.
- Milestone D, mail: the address used is the person's own, else their group contact's; a pass is never attached when the address is shared. Each delivery's personalized copy is sealed when the campaign is approved, and the worker checks the person again just before sending (contact changed, pass reissued, no longer eligible). Our migration `cms_mail_reports` adds the receipt store for provider callbacks (`provider_events`), suppressions and exports, and the outbox jobs `mail.delivery` and `export.render`.
- Milestone D, reports: CSV only (XLSX and PDF deferred; printing is the browser's print of the screen). The payment register lists payments that still stand; daily totals and cashiers count gross by payment day and reversals by reversal day, so net matches the ledger. Report responses are the contract's Page plus a `report` object (columns, totals, filters, tags) and the area's cards and charts. API additions beyond openapi.yaml, each marked in `router.ts`: `GET /public/content`, `GET /content/{id}`, `GET /content/{id}/preview`, `GET /campaigns/{id}`, `GET /exports/{id}/file`. Attendees now take the request's clock for their registration time (with the transaction's elapsed time added, so people added together keep their order), like every other record.
- Milestone E, people: role templates are read-only (changed by reviewed migration); there is no "view as role" preview and no impersonation of any kind. Inviting adds the team record only: Supabase Auth sends the sign-in email, so the dialog lists that step instead of claiming an invitation went out. A staff account's state (invited, active, locked, disabled) is global; locking someone who works in another event needs `users` there too. API additions beyond openapi.yaml, each marked in `router.ts`: `GET /profile/details`, `PATCH /profile`, `GET /roles`, `GET|POST /staff`, `PATCH /staff/{id}`, `POST /assignments`, `DELETE /assignments/{id}`, `GET /sessions`, `DELETE /sessions/{id}`, `GET|PATCH /settings`, `PATCH /attendees/{id}`, `POST /attendees/{id}/cancel`, `POST /attendees/{id}/restore`. Our migration `staff_admin` adds the staff version, encrypted email and inviter, and `staff_reach` (how many other events a person works in, and how many of those the caller manages).
- Milestone E, settings: graduation years, host batch and time zone are read-only (records already depend on them). Moving an event back to draft is refused; live → closed → live or archived.
- Milestone E, corrections: a name correction replaces the whole name (an empty optional part is cleared) and opens a duplicate review if the new name matches someone; the pass is kept, since the QR carries no name.

## Next

Milestone E's remaining items are the organizer's, listed in `docs/Organizer-confirmations.md` (attendance and peak scan rate, restore test, staff onboarding, consent wording, retention, program timing, sponsor permissions, photography, stock counts, sender setup, operator training), plus a screen-reader pass of check-in and payment. With explicit approval: the cloud project, deploying the Edge Functions and Vercel, scheduling the worker and Mailjet in sandbox mode, following `docs/Deployment-checklist.md`. No milestone authorizes live deployment, external email or DNS changes.
