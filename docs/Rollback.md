# Rollback procedure

For the technical owner on duty. Decide quickly, act on one layer at a time, and write down every step (time, who, what) in Event day → Incidents.

## First: stop the harm without losing records

Most problems are fixed by closing a desk, not by redeploying. In **Event settings → Control panel** a super administrator can switch off online registration, walk-ins, check-in, merchandise orders, raffle draws or the venue screen. Each switch takes effect on the next request and is audited. Nothing recorded is lost. Desks can fall back to a paper list of names and batches, and enter it later by name at Check-in (offline work isn't built; a printable sheet is a known gap).

## The app or gateway (Vercel)

When a new deployment misbehaves (screens broken, gateway errors) and the API itself is healthy:

1. Vercel → Deployments → the last working deployment (recorded in the deployment checklist) → **Promote to production** (instant rollback).
2. Check `GET /api/v1/events/<slug>/public` answers 200, then sign in at one desk.

This changes no data. Browsers pick up the old app on their next load.

## The Edge Functions

When API errors (5xx with request ids in the Edge Function log) started with a function deploy:

1. Redeploy the previous commit's functions: `git checkout <last good commit>`, then `npx supabase functions deploy spct-api --no-verify-jwt` (and `spct-worker` if it changed).
2. Check the error rate falls and a scan works at one gate.

The previous functions must match the database's migrations. Functions never need a newer migration than the one they were tested with, so going back one deploy is safe unless that deploy shipped a migration (next section).

## A migration

Migrations are never edited or reversed in place. If a new migration causes harm:

1. Close the affected desks (above).
2. Write a new, reviewed migration that undoes the change (for example, restoring a constraint or a setting). Test it with `npm run test:pg` against a copy, then apply it.
3. Only if data was damaged: restore into a **separate** project ([Operations.md](Operations.md), *Backups and restore*). Compare, then copy back only the damaged records with a reviewed script, logged in Incidents. Never restore a backup over the live database during the event: it would erase every arrival, payment and award since the backup.

## Mail

If a campaign was approved by mistake:

1. Communications → Messages → the campaign → **Cancel**. Copies not yet sent stop. Copies already handed to Mailjet can't be recalled.
2. If live sending itself is the problem, set the Edge Function secret `SPCT_MAIL_MODE=capture` and redeploy the worker. Queued copies wait; nothing more leaves.

## DNS

If a DNS change broke the site or mail:

1. Put back the previous records exactly as recorded in the deployment checklist (names, values, TTLs).
2. Changes take up to the old TTL to reach everyone, so keep the old deployment reachable at its Vercel URL meanwhile.

## Credentials

If a key or password may be exposed:

- **Database login:** rotate the `spct_api` password and update `SPCT_POOL_URL`.
- **Gateway secret:** rotate `SPCT_GATEWAY_SECRET` in both Vercel and the Edge Function secrets at the same time. Requests fail between the two updates.
- **Staff accounts:** lock affected accounts in User management (this ends their sessions).
- **Encryption and lookup keys:** `SPCT_ENCRYPTION_KEY` and `SPCT_LOOKUP_KEY` can't simply be rotated. Data is encrypted and indexed with them. Rotation needs a reviewed re-encryption job, not built yet.

## After any rollback

- Note the request ids, times and the decision in Incidents.
- Fix forward on a branch, with a test that reproduces the problem, before deploying again.
