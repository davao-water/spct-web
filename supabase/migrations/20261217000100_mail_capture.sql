-- Development mail capture (SPCT_MAIL_MODE=capture): messages are kept here and never sent.
-- Same rules as every other event table: private schema, runtime role only, event-scoped RLS.
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;
CREATE TABLE mail_capture (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 kind text NOT NULL,
 recipient text NOT NULL,
 subject text NOT NULL,
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id)
);
CREATE INDEX mail_capture_ix0 ON mail_capture(event_id,created_at);
REVOKE ALL ON mail_capture FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON mail_capture TO spct_runtime;
ALTER TABLE mail_capture ENABLE ROW LEVEL SECURITY;
CREATE POLICY mail_capture_runtime ON mail_capture TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
COMMIT;
