-- Milestone E: user management and event settings. Staff rows are global (Access-and-reports.md:
-- "Staff, role definitions, permission mappings and login history are global"), so what an event's
-- administrators may see of them is decided by the API: people with a role in the event, and people
-- invited from it who have no role yet. Adds what those screens need:
--  * version, for If-Match on a staff member's state and profile;
--  * an encrypted copy of the email (the kit keeps only its keyed digest, which can't be shown), bound
--    to the staff row rather than to an event, and filled in at invitation and at each sign-in;
--  * which event invited them, and who, so a pending invitation is listed where it was made.
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;

ALTER TABLE staff
 ADD COLUMN version integer NOT NULL DEFAULT 1,
 ADD COLUMN email_cipher text,
 ADD COLUMN invited_event_id uuid REFERENCES events(id),
 ADD COLUMN invited_by uuid REFERENCES staff(id),
 ADD COLUMN updated_at timestamptz;
CREATE INDEX staff_ix0 ON staff(invited_event_id);

-- Revoking a role deletes the assignment (granted in the kit's migration). The audit log keeps who
-- held it and who removed it.

-- An account's state is global, but the runtime role sees one event's assignments. Before an event's
-- administrator locks or disables someone, the API asks: in how many other events does this person
-- work, and in how many of those may the administrator manage users? Counts only, no event names.
CREATE FUNCTION spct_private.staff_reach(target uuid, actor uuid, this_event uuid)
RETURNS TABLE(other_events integer, managed_events integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  WITH others AS (
    SELECT DISTINCT event_id FROM spct_private.assignments WHERE staff_id = target AND event_id <> this_event
  )
  SELECT (SELECT count(*)::integer FROM others),
         (SELECT count(*)::integer FROM others o
           WHERE EXISTS (SELECT 1 FROM spct_private.assignments a
                          JOIN spct_private.role_permissions rp ON rp.role_code = a.role_code AND rp.permission = 'users'
                         WHERE a.staff_id = actor AND a.event_id = o.event_id))
$$;
REVOKE ALL ON FUNCTION spct_private.staff_reach(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION spct_private.staff_reach(uuid, uuid, uuid) TO spct_runtime;

COMMIT;
