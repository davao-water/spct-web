# Confirmations needed from the organizers

For the organizing committee. Acceptance item E.3 asks for these to be confirmed before launch. The software can't decide them: each needs a named person's answer. Until then, the system keeps the safe default in the last column.

| # | Topic | Question for the organizers | Until confirmed |
|---|---|---|---|
| 1 | Expected attendance | How many people are expected, and how many arrive in the busiest 15 minutes? | Capacity targets aren't set. The local rehearsal handled 2,000 people and 10 desks with no errors; real latency adds network time. |
| 2 | Peak scan rate and desks | How many gates and desks, and how many devices at each? | Rehearsed with 10 desks. |
| 3 | Database restore | Which Supabase plan (backup frequency and point-in-time)? Who holds the three server keys? When is the restore drill? | No production project exists yet. |
| 4 | Staff onboarding and revocation | Who are the super administrators (at least two)? Who approves new staff, and who removes them after the event? | Only the person who sets up the project is an administrator. |
| 5 | Protected exports | Where may CSV exports with contact details be stored, and for how long? | Exports expire from the server after 15 minutes, and every export is audited. |
| 6 | Application monitoring | Who watches errors on event day, and how are they alerted? | Logs only (Supabase and Vercel); no alerting. |
| 7 | Consent wording | The exact consent text and its version label, shown at registration. | Registration records the version `draft-1`. |
| 8 | Retention | How long are registrations, contact details, the activity log and email records kept after the event, and who deletes them? | Kept until deleted by the database owner. No automatic purge is built. |
| 9 | Program timing | The official start time and program. | The site may show "time to be announced" (the `time_unconfirmed` setting). |
| 10 | Sponsor permissions | Written permission for each sponsor's name and logo on the site and venue screen. | Sponsors appear only when content staff publish them. |
| 11 | Catalog photography | Approved product photos and their source. | The catalog has no photos (provided assets only). |
| 12 | Stock counts | Counted opening stock per item and size, and who counts it. | Stock is zero until recorded through Inventory with a reason. |
| 13 | Sender setup | The sending address and name, the reply-to address, and approval to verify the domain in Mailjet (DNS change). | Mail stays in capture: nothing is sent. |
| 14 | Operator training | Who trains each desk, and when is the rehearsal? | The [Operations.md](Operations.md) desk notes are ready. The scripted multi-role rehearsal is `npm run rehearse:event`. |
| 15 | Launch approval | Approval for production deployment, live email and each DNS change, by name and date. | Nothing is deployed, no email leaves, DNS is untouched. |

Checked by the software, no decision needed:

- No demo records in production. No migration inserts people, staff, orders or payments.
- No preview credentials or role impersonation. The rehearsal sign-in and captured mail answer 404 in any production configuration, the production entry points can't reach the rehearsal code, and there is no "act as" route.

All of these run with `npm test` (`server/tests/production-safety.test.ts`).
