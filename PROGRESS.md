# SPCT portal v2 — progress

Branch `v2`. Implements the SPCT Claude Development Kit v2 (revision 2). `main` stays v1 (paid registration).

## Status

**Milestone A — registration to gate: built and rehearsed locally; cloud run pending.**
The domain API, its database rules, the public registration, My Registration and the staff screens are complete for milestone A. The API passes its acceptance tests on the kit's migration in PGlite (real Postgres in WebAssembly), and the whole flow was walked in a browser against the local rehearsal. Nothing is deployed; no real email is sent; payments stay off.

Checks on 2026-12-17: `npx eslint .` clean; `npx vitest run` 18 files, 117 tests pass (30 of them the API in `server/`); `npm run build` passes (only the bundle-size warning).

**Milestone B — fundraising: built and rehearsed locally; cloud run pending.**
Products, sizes and bundles, reservations, offline collection (cash, GCash, bank transfer: recorded by staff, never charged online), pickup with partial releases, returns, payment reversal, stock adjustment, the stock ledger and the daily cash worksheet. 18 acceptance tests in `server/tests/milestone-b.test.ts` pass (48 API tests in all). The public shop, bag, registration step and My Registration orders, and the staff Merchandise page were walked in a browser against the local rehearsal, including the kit's ₱5,000 Complete-bundle example.

Checks on 2026-12-18: `npx eslint .` clean; `npx vitest run` 21 files, 149 tests pass; `npm run build` passes (only the bundle-size warning).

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

## Not yet verified (commands not run)

- **Concurrency on real Postgres.** PGlite has one connection, so the two-gate race, concurrent classmate additions, the last-shirt race and release-versus-reversal ran serialised. Reservations lock every SKU in ascending id order; payments, releases, reversals and cancellations lock the order row first. The code locks the attendee/group row and the partial unique indexes back it up, but the kit's two-connection barrier tests still need the cloud project.
- **`tests/supabase.sql`, `tests/check.py`, `tests/contract.py`** from the kit: need psql/Python, not installed.
- **Edge Function deploy and the Vercel function**: written, not deployed (no authorization yet). `spct-api/index.ts` is type-checked only through its shared modules; its `npm:` imports are Deno-only.
- **Supabase pooler with the custom `spct_api` login**: expected to work (Supavisor accepts database roles), untested.

## Local start and reset

```sh
npm install
npm run dev            # http://localhost:5173/spct/alumni/ — local PGlite rehearsal when no env is set
npx vitest run server  # the API acceptance tests
```

The rehearsal keeps its database in `.tmp/pglite` and its generated keys in `.tmp/dev-keys.json` (git-ignored). It opens the event, adds a rehearsal administrator and 60 synthetic registrations. Captured emails (the access codes) show in the app's "Rehearsal only" box. Reset: stop the dev server, delete `.tmp/pglite` and `.tmp/dev-keys.json`.

## Cloud development project (pending: needs the project)

1. Create a new, separate Supabase project (not the v1 one). Authentication → turn off public sign-ups, turn on TOTP MFA.
2. SQL Editor: run every file in `supabase/migrations/` in name order, each once (`20261216000100_spct.sql`, `20261217000100_mail_capture.sql`, `20261217000200_challenge_aliases.sql`).
3. `node scripts/spct-keys.ts` → keep the output in `.env.development.local` (git-ignored). Put the password into `supabase/setup/runtime_login.sql` and run it once.
4. `.env.development.local`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable), `SUPABASE_URL`, `SPCT_POOL_URL=postgresql://spct_api.<ref>:<password>@<pooler-host>:6543/postgres`, the three keys, `SPCT_MAIL_MODE=capture`, `SPCT_DEV_TOOLS=true`, and `SPCT_OWNER_URL` for the owner script only.
5. `node --env-file=.env.development.local scripts/spct-admin.ts invite you@example.org "Your Name"`, then invite the same email under Authentication → Users. `… spct-admin.ts rehearsal on` opens the event for a rehearsal.
6. `npm run dev` now uses the cloud database (Edge code in-process). Deploying the Edge Function (`npx supabase functions deploy spct-api --no-verify-jwt`, secrets via `npx supabase secrets set`) and Vercel needs separate approval.

## Design deviations

- Registration has four steps for now: the reference's Merchandise step belongs to milestone B.
- Passes are shown after the emailed code is entered (the kit's "require email verification before revealing passes"), not straight after submitting.
- Duplicate merge is not built: staff can mark a pair distinct; "merge" answers 501 rather than half-merging.
- Contact edits (`editMyContact`) are not built: changing the email needs verification of the new address first.
- Access codes: our migration `challenge_aliases` lets a throttled code request return a fresh id that resolves to the group's latest usable code (the kit's throttle otherwise returned an id no code could match). The registration page also waits 60 s before offering a new code.
- Milestone B API additions beyond openapi.yaml, each marked in `router.ts`: `GET /orders/buyers` (find a buyer by name or reference without registration access), `POST /orders/lookup` (a scanned pass at the merchandise desk), `GET /products` (hidden products and exact stock for staff), `GET /collections/summary` (the daily worksheet; the contract's Page has no room for totals). `POST /cash-counts` also takes an optional `cashierId` for staff with `all`.
- Settings added: `payment_methods` (missing = cash only), `sales_from`/`sales_until`, `low_stock` (default 5). The local rehearsal opens sales with all three methods, lists the catalog and records opening stock through the ledger.
- Orders placed during registration are reserved after the emailed code is entered (an order needs the organizer session), one per attendee. No reservation expiry until the committee chooses a policy.
- `POST /products` makes individual items only; bundles and their parts change by reviewed migration.
- Staff session expiry is noticed on the next profile check (for example when the window regains focus), not on every 401.
- Mail: only `capture` exists; `sandbox`/`live` refuse to send. No outbox worker yet (the access code is an immediate transactional message, sent after commit).

## Next

On the cloud project, run the two-connection race tests for milestones A and B; then milestone C (raffle, operations and monitor).
