-- A throttled code request sends nothing, yet must still answer with a fresh id (a repeated id would
-- tell a caller that the reference and email match). The fresh id is kept here as another name for
-- the group's latest unused code, so the code already in the person's inbox works with it.
-- Wrong tries still count on the one challenge row, so aliases add no extra guesses.
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;
CREATE TABLE challenge_aliases (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 challenge_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,challenge_id) REFERENCES challenges(event_id,id) ON DELETE CASCADE
);
CREATE INDEX challenge_aliases_ix0 ON challenge_aliases(event_id,challenge_id);
REVOKE ALL ON challenge_aliases FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON challenge_aliases TO spct_runtime;
ALTER TABLE challenge_aliases ENABLE ROW LEVEL SECURITY;
CREATE POLICY challenge_aliases_runtime ON challenge_aliases TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
COMMIT;
