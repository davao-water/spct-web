# Operations guide

For the organizing committee and the people running the desks on event day. Written for the system as built on the `v2` branch (milestones A–E). Nothing here is deployed yet. Every external step (email, DNS, production) needs the organizers' explicit approval first; see [Organizer-confirmations.md](Organizer-confirmations.md).

## Roles and desks

Each person gets only the role for their desk. Roles are global templates (the kit's ten). They are given per event under **User management → Users**.

| Desk | Role | Can do | Cannot do |
|---|---|---|---|
| Registration desk | Registration Committee | Find people, see contact details, add registrations and walk-ins, correct names, cancel and restore | Check people in, take payments |
| Gate | Attendance Committee | Scan passes, admit by name, undo a mistaken check-in | See contact details, sell |
| Cashier | Cashier | Create orders, record payments, count own cash | Reverse payments, see other cashiers' totals |
| Releasing | Releasing Committee | Mark ready, hand over items | Undo a handover (an Event Administrator does) |
| Raffle | Raffle Committee | Prizes, draws, redraws, claims | Anything outside the raffle |
| Website | Content Manager | Draft, schedule and publish website content; the venue screen | Settings, users |
| Batch coordinator | Batch Coordinator (one batch year) | Names and counts for that year only | Contact details, other years |
| Auditor | Auditor | Dashboard, reports, activity log; contact details masked | Any change |
| Event administrator | Event Administrator | Every desk, corrections, reversals, communications, event day | User management, event settings |
| Super administrator | Super Administrator | Everything, including users and event settings | Change their own account state |

Rules the system enforces whatever the screen shows:

- Every request checks the person's role again. Removing a role or locking an account ends access on the next click.
- The event always keeps at least one active person who can manage users and one who can change settings. The last one can't be removed or locked.
- Only a super administrator can give or remove a role that manages users or settings.
- There is no "act as" or role preview. Test a desk with a real test account that holds that role.

## Staff onboarding and offboarding

Onboarding (a super administrator):

1. **User management → Users → Invite.** Enter the person's name and email. This creates an invited account in the event. It sends nothing.
2. Give the role (and the batch year for a batch coordinator).
3. In Supabase, under **Authentication → Users → Invite**, invite the same email. Supabase Auth sends the invitation, using the approved SMTP sender only.
4. The person signs in with the emailed link and sets up the authenticator app (the second step is required). Their first sign-in links the account and makes it active.

Offboarding:

- **Leaving one event:** remove their roles. When the last role goes, their sessions in that event end.
- **Lost phone or suspicion:** lock the account, with a reason. This ends all of their sessions at once. Unlock with a reason once resolved.
- **Leaving the team:** disable the account, then remove the person from Supabase Auth.
- **Ending a sign-in without changing the account:** User management → Sessions → end session.

Every change is in the activity log with who, when and why.

## Before event day

- **Event settings:** check every tab (title, venue, start time, windows, classmate limit, payment methods, low-stock level, raffle rules). Each save shows "before → after" and is audited.
- **Stock:** record the counted delivery under Merchandise → Inventory with a reason, one item at a time.
- **Prizes:** enter every prize and sponsor (Raffle → Prizes) and check the eligibility rules (check-in required, repeat winners).
- **Website:** schedule announcements and the program. Preview each before publishing.
- **Statistics:** after any bulk import or restore, the database owner runs `ANALYZE;` in the SQL editor (see *Performance* below).
- **Readiness:** Event day → Readiness. Work through the eight opening checks; each is recorded with who and when.
- **Accounts:** sign in at every desk device with that desk's own account. Don't share accounts between desks.

## Event day

- **Gate:** scan the QR. "Admitted" is the first arrival. "Already" shows when and where that person arrived. A revoked or unknown pass is refused. Walk-ins are added at the registration desk and admitted in one step. A mistaken check-in is undone with a reason by someone with *Correct attendance*.
- **Registration desk:** corrections are on the person's record: *Correct name* keeps the pass; *Cancel* revokes it. A person who already checked in can't be cancelled; undo the check-in first. *Restore* issues a new pass, and the old QR stays dead.
- **Duplicates:** a name and batch that match someone wait under Registrations → Duplicates, without a pass, until staff mark them distinct. Cancelling one of a pair releases the other with a pass.
- **Cashier:** a payment is recorded once, in full, offline (cash, GCash or bank reference). A reversal needs an Event Administrator, a reason, and nothing handed over yet. Count cash at the end of each shift.
- **Raffle:** only checked-in, active people outside unresolved duplicates are drawn. Each draw stores its pool and rules first, so it can be replayed but never re-drawn. An absent winner is replaced with a reason; both stay in the history.
- **Venue screen:** pair it with a one-time code from Live event monitor. It shows only approved fields. *Hold* hides everything at once.
- **Incidents and handover:** Event day → Incidents and Handover. Every note and earlier value is kept.

## Monitoring

- **Health:** `GET /api/v1/events/<slug>/public` answers 200 when the gateway, the Edge Function and the database all work. Check it from outside before doors open.
- **Errors:** an error shown to staff carries a *request id*. The same id appears in the Supabase Edge Function log (`spct <request id> <method> <route> <message>`) and in Vercel's function log for the gateway. Report the id, not a screenshot of personal data.
- **Watch on event day:**
  - Edge Function error rate (any 5xx is a bug, since refusals are 4xx).
  - Gate scan latency.
  - The worker's last run (Supabase Cron history).
  - Database CPU and connections in the Supabase dashboard.
- **Alerting:** not configured. Who is paged, and how, is an organizer decision.
- **Rehearsal measurements:** from the local load test (`npm run test:pg`; see PROGRESS.md), on one laptop with no network hop, 10 desks scanning 2,060 passes:
  - Scans: p50 15 ms and p95 28 ms, with no errors.
  - Real latency adds the phone, Wi-Fi, Vercel and Supabase round trips.
  - Capacity targets wait for the organizers' expected attendance and peak scan rate.

## Performance

The planner needs current statistics. After a bulk import, a restore or a large correction, the database owner runs `ANALYZE;`. Our migration `20261221000200_event_day_statistics.sql` makes autovacuum analyse the event-day tables much sooner than its default. Without statistics, one rehearsal snapshot of the live monitor took 1.1 s instead of 20 ms.

## Reports, exports and personal data

- Exports are CSV files made on request. Each export is audited. The file is checked against the requester's access again on download and expires after 15 minutes.
- Exports with contact details are personal data. Download them only to the committee's approved storage, and delete them when done.
- Mail stays in **capture** mode (nothing leaves the system) until the organizers approve the Mailjet sender and live sending.
- How long registrations, contact details, the activity log and exports are kept after the event is still to be decided ([Organizer-confirmations.md](Organizer-confirmations.md)). No automatic purge is built yet.

## Backups and restore

- **What must be backed up:**
  - The database, through the Supabase project's backups.
  - The three server keys, `SPCT_ENCRYPTION_KEY`, `SPCT_LOOKUP_KEY` and `SPCT_GATEWAY_SECRET`, kept in the organizers' password manager. Without `SPCT_ENCRYPTION_KEY` a restored database's contact details, passes and export files can't be read. Without `SPCT_LOOKUP_KEY`, sign-ins and email look-ups no longer match.
- **Restore drill** (before the event, into a *separate* project, never over production):
  1. Restore the latest backup into the new project.
  2. Run `ANALYZE;`.
  3. Point a local `npm run dev` at it with the same keys.
  4. Open a few registrations and check their contact details and passes display.
  5. Record how long it took.

  See [Rollback.md](Rollback.md) for what to do on the day.
