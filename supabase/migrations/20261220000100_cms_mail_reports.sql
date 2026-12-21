-- Milestone D: website content, communications and reports. Adds what the kit's tables leave to the
-- implementation: campaign and delivery bookkeeping, a durable provider-event receipt table
-- (Platform.md: "Add a durable provider-event receipt table before enabling callbacks"), suppressed
-- addresses, short-lived report exports, a lookup id on captured mail for reconciling after a worker
-- crash, and the seven message templates for every existing event.
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;

ALTER TABLE content_items
 ADD COLUMN created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ADD CONSTRAINT content_items_section CHECK(section IN
  ('homepage','announcements','program','sponsors','merchandise','faqs','gallery','committee','contact','sharing')),
 ADD CONSTRAINT content_items_position CHECK(position>=1);
CREATE INDEX content_items_ix0 ON content_items(event_id,section,position);

ALTER TABLE campaigns
 ADD COLUMN kind text,
 ADD COLUMN staff_id uuid REFERENCES staff(id),
 ADD COLUMN digest text,
 ADD COLUMN cancelled_at timestamptz,
 ADD COLUMN cancelled_by uuid REFERENCES staff(id),
 ADD COLUMN cancel_reason text,
 ADD CONSTRAINT campaigns_state CHECK(state IN ('draft','approved','cancelled')),
 ADD CONSTRAINT campaigns_kind CHECK(kind IS NULL OR kind IN ('invitation','registration','qr','pickup','payment','raffle','update')),
 ADD CONSTRAINT campaigns_approved CHECK((approved_at IS NULL)=(approved_by IS NULL) AND (state<>'approved' OR approved_at IS NOT NULL)),
 ADD CONSTRAINT campaigns_cancelled CHECK((cancelled_at IS NULL)=(cancelled_by IS NULL) AND (cancelled_at IS NULL)=(cancel_reason IS NULL)
  AND (state='cancelled')=(cancelled_at IS NOT NULL));

ALTER TABLE deliveries
 ADD COLUMN created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ADD COLUMN updated_at timestamptz,
 ADD CONSTRAINT deliveries_state CHECK(state IN ('queued','sending','sent','skipped','failed','cancelled','bounced','blocked','spam','unsubscribed')),
 ADD CONSTRAINT deliveries_reason CHECK(state NOT IN ('skipped','failed','cancelled') OR length(trim(coalesce(reason,'')))>0);
CREATE INDEX deliveries_ix3 ON deliveries(event_id,created_at);

ALTER TABLE mail_templates
 ADD CONSTRAINT mail_templates_kind CHECK(kind IN ('invitation','registration','qr','pickup','payment','raffle','update'));

-- Each provider callback once: the provider retries and repeats events, so the receipt is the dedupe.
CREATE TABLE provider_events (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 provider text NOT NULL,
 event_key text NOT NULL,
 kind text NOT NULL,
 delivery_id uuid,
 occurred_at timestamptz,
 received_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,provider,event_key),
 FOREIGN KEY(event_id,delivery_id) REFERENCES deliveries(event_id,id)
);

-- Addresses that bounced, were blocked or asked to stop: keyed digests only, never the address.
CREATE TABLE mail_suppressions (
 event_id uuid NOT NULL REFERENCES events(id),
 contact_hash text NOT NULL,
 reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,contact_hash)
);

-- A report export: rendered by the worker outside the request, kept encrypted for a short time,
-- and handed out only after the requester's permission is checked again.
CREATE TABLE exports (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 report text NOT NULL,
 filters jsonb NOT NULL,
 format text NOT NULL CHECK(format IN ('csv')),
 staff_id uuid NOT NULL REFERENCES staff(id),
 state text NOT NULL CHECK(state IN ('queued','ready','failed','refused','expired')),
 row_count integer,
 file_cipher text,
 filename text,
 error text,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ready_at timestamptz,
 expires_at timestamptz,
 PRIMARY KEY(event_id,id),
 CHECK((state='ready')=(file_cipher IS NOT NULL)),
 CHECK(state<>'ready' OR expires_at IS NOT NULL)
);
CREATE INDEX exports_ix0 ON exports(event_id,staff_id,created_at);

ALTER TABLE mail_capture ADD COLUMN custom_id text;
CREATE INDEX mail_capture_ix1 ON mail_capture(event_id,custom_id);

REVOKE ALL ON provider_events, mail_suppressions, exports FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON provider_events, mail_suppressions TO spct_runtime;
GRANT SELECT, INSERT, UPDATE ON exports TO spct_runtime;
ALTER TABLE provider_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY provider_events_runtime ON provider_events TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE mail_suppressions ENABLE ROW LEVEL SECURITY;
CREATE POLICY mail_suppressions_runtime ON mail_suppressions TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE exports ENABLE ROW LEVEL SECURITY;
CREATE POLICY exports_runtime ON exports TO spct_runtime
 USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid)
 WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);

-- The seven templates (Workflows.md E), from v29's wording. Tokens are filled per recipient.
INSERT INTO mail_templates(event_id,id,kind,subject,body)
SELECT e.id, gen_random_uuid(), t.kind, t.subject, t.body
FROM events e CROSS JOIN (VALUES
 ('invitation','See you at {event}, Batch {batch}!',
  E'Hello {name},\n\nBalik. Magkita. Magsadya. Join your fellow Petreans at {venue} on {date} at {time}. Admission is free.\n\nWe look forward to welcoming you home!'),
 ('registration','You’re registered, {name}!',
  E'Hello {name},\n\nYour place at {event} is confirmed. Your registration reference is {reference}. Please present your pass at check-in.\n\n{date} · {time}\n{venue}'),
 ('qr','Your Petrean check-in pass',
  E'Hello {name},\n\nHere is your personal pass for {event}. Please keep it private and show it at the entrance on {date}.'),
 ('pickup','Your SPCT merchandise is ready',
  E'Hello {name},\n\nYour paid merchandise is ready for pickup. Please bring your registration reference {reference} to the releasing desk at {venue}.'),
 ('payment','Complete your merchandise order',
  E'Hello {name},\n\nWe have a pending payment for your merchandise reservation. Please visit the cashier to settle it. Homecoming admission remains free.'),
 ('raffle','Congratulations, {name}!',
  E'You were selected in the homecoming raffle. Please check with the raffle committee at {venue} and present your registration reference {reference}.'),
 ('update','An update from {host}',
  E'Hello {name},\n\nHere’s the latest update for Batch {batch} about {event}.')
) AS t(kind,subject,body)
ON CONFLICT (event_id,kind) DO NOTHING;
COMMIT;
