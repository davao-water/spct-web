-- The venue display's pairing store (Architecture.md: "Add a dedicated pairing store when implementing
-- this surface"). Staff with `monitor` issue a one-time code; the screen exchanges it for a display-only
-- grant that is short-lived, revocable and re-checked on every refresh. Only keyed hashes of the code and
-- the grant are stored. A grant reads the public-safe projection and nothing else.
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;
CREATE TABLE display_pairings (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 label text NOT NULL CHECK(length(trim(label)) BETWEEN 1 AND 60),
 code_hash text NOT NULL UNIQUE,
 code_expires_at timestamptz NOT NULL,
 grant_hours integer NOT NULL CHECK(grant_hours BETWEEN 1 AND 24),
 token_hash text UNIQUE,
 paired_at timestamptz,
 expires_at timestamptz,
 last_seen_at timestamptz,
 revoked_at timestamptz,
 revoked_by uuid REFERENCES staff(id),
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 CHECK((token_hash IS NULL)=(paired_at IS NULL)),
 CHECK((paired_at IS NULL)=(expires_at IS NULL)),
 CHECK((revoked_at IS NULL)=(revoked_by IS NULL))
);
CREATE INDEX display_pairings_ix0 ON display_pairings(event_id,created_at);
REVOKE ALL ON display_pairings FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON display_pairings TO spct_runtime;
ALTER TABLE display_pairings ENABLE ROW LEVEL SECURITY;
CREATE POLICY display_pairings_runtime ON display_pairings TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
COMMIT;
