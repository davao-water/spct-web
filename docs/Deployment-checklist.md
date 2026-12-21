# Deployment checklist

For whoever deploys. **Nothing in this list may be done without the organizers' explicit, written approval for that step** (production deployment, any external email, any DNS change). See [Organizer-confirmations.md](Organizer-confirmations.md). Platform decisions come from the kit's `docs/Platform.md`: Vercel for the app and gateway, Supabase for the Edge Functions, database and staff sign-in, Mailjet for mail, and DNS at Hostinger.

## 0. Before anything

- [ ] Approval recorded: who approved, what, and when.
- [ ] `npm run lint`, `npm test`, `npm run test:pg` and `npm run build` pass on the commit being deployed. Note the commit id.
- [ ] Production is a **new** Supabase project, separate from development. No development data or keys are copied into it.
- [ ] The production event stays in **draft** until the organizers open it.

## 1. Supabase project

- [ ] Authentication:
  - Public sign-ups off.
  - TOTP MFA on.
  - Site URL and redirect URLs set to the production origin only.
- [ ] SMTP for Auth email uses the approved Mailjet sender. Configure it only after DNS (step 4) has verified the domain.
- [ ] SQL editor: run every file in `supabase/migrations/` in name order, each exactly once. Record the list.
- [ ] Do **not** run `server/rehearsal.ts` or `server/synthetic.ts`, or anything that inserts people. The migrations insert only roles, permissions, the event, the catalog, stations and templates. `server/tests/production-safety.test.ts` checks that.
- [ ] Run `supabase/setup/runtime_login.sql` with a new password. The `spct_api` login must be a member of `spct_runtime` only.
- [ ] The Data API must not expose `spct_private`. Check under Settings → API → exposed schemas.
- [ ] Backups: confirm the plan's daily backups and point-in-time option, and do the restore drill ([Operations.md](Operations.md)).

## 2. Keys and secrets

- [ ] `node scripts/spct-keys.ts` on a trusted machine generates the production keys. Store them in the organizers' password manager **before** using them (see Operations → Backups).
- [ ] Edge Function secrets (`npx supabase secrets set`):
  - `SPCT_POOL_URL` (the `spct_api` login through the transaction pooler, port 6543).
  - `SPCT_GATEWAY_SECRET`, `SPCT_LOOKUP_KEY`, `SPCT_ENCRYPTION_KEY`.
  - `SPCT_MAIL_MODE=capture`.
  - `SUPABASE_URL`.
  - For the worker: `SPCT_WORKER_SECRET`, `SPCT_CALLBACK_SECRET` (each at least 32 characters) and `SPCT_WORKER_EVENTS`.
  - **Never** `SPCT_DEV_TOOLS`. The functions ignore it anyway.
- [ ] Vercel environment variables, **Production** only:
  - `SPCT_GATEWAY_SECRET`, `SPCT_EDGE_BASE_URL`, `APP_ORIGIN`.
  - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (the publishable key only) and `VITE_SPCT_EVENT_SLUG`.
- [ ] Preview deployments get no production secrets (kit rule).
- [ ] No `sb_secret_`/service-role key, database URL or Mailjet credential is in any `VITE_` variable or in the repository.

## 3. Functions and app

- [ ] `npx supabase functions deploy spct-api --no-verify-jwt` and `npx supabase functions deploy spct-worker --no-verify-jwt`.
- [ ] A direct request to the function URL without the gateway's signature answers **401**.
- [ ] Supabase Cron calls `POST …/spct-worker/run` every minute with `Authorization: Bearer $SPCT_WORKER_SECRET`.
- [ ] Deploy the Vercel project from the recorded commit. Record the deployment id; it is the rollback target for the next deploy.
- [ ] Smoke test on the production URL, with test accounts that are removed afterwards:
  - [ ] `GET /api/v1/events/<slug>/public` answers 200.
  - [ ] The staff sign-in flow (email link, authenticator) works.
  - [ ] The first super administrator was invited with `scripts/spct-admin.ts invite` (owner URL, used once, then removed from the machine).
  - [ ] No rehearsal sign-in button and no "Rehearsal only" mail box appear anywhere.
  - [ ] `POST /api/v1/events/<slug>/dev/login` answers 404.

## 4. Domain and mail (separate approval for each)

- [ ] Follow the kit's `docs/Platform.md`, *Domain and launch runbook*:
  - Verify the authoritative nameservers first.
  - Export the existing records and TTLs.
  - Preserve MX and existing SPF senders.
  - Copy the exact Vercel and Mailjet values.
- [ ] Record the previous DNS values (for [Rollback.md](Rollback.md)).
- [ ] Mailjet:
  - Domain verified (SPF, DKIM), sender approved.
  - Callback URL `…/spct-worker/callbacks/mailjet` with Basic auth `spct:$SPCT_CALLBACK_SECRET`.
- [ ] Sandbox test with synthetic content only. `SPCT_MAIL_MODE=live` only after separate approval.

## 5. Opening

- [ ] The organizers open the event (Event settings → Control panel: draft → live, then registration on) on the agreed date.
- [ ] Watch the first hour: error rate, the worker's runs, and the first real registrations in the dashboard.
