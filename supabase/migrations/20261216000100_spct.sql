-- Fresh Supabase project only. Never apply the portable source scripts separately.
BEGIN;
CREATE SCHEMA spct_private;
REVOKE ALL ON SCHEMA spct_private FROM PUBLIC, anon, authenticated, service_role;
SET LOCAL search_path = spct_private, pg_catalog;
CREATE ROLE spct_runtime NOLOGIN NOINHERIT NOBYPASSRLS;
GRANT USAGE ON SCHEMA spct_private TO spct_runtime;
CREATE TABLE events (
 id uuid PRIMARY KEY, slug text UNIQUE NOT NULL, title text NOT NULL, venue text NOT NULL,
 starts_at timestamptz NOT NULL, zone text NOT NULL DEFAULT 'Asia/Manila',
 host_batch integer NOT NULL, host_label text NOT NULL, min_batch integer NOT NULL DEFAULT 1948,
 max_batch integer NOT NULL, state text NOT NULL CHECK(state IN ('draft','live','closed','archived')),
 version integer NOT NULL DEFAULT 1, settings jsonb NOT NULL DEFAULT '{}',
 CHECK(min_batch<=max_batch), CHECK(host_batch BETWEEN min_batch AND max_batch)
);
CREATE TABLE staff (
 id uuid PRIMARY KEY, email_key text UNIQUE NOT NULL, display_name text NOT NULL,
 auth_user_id uuid UNIQUE, status text NOT NULL CHECK(status IN ('invited','active','locked','disabled')),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK(status<>'active' OR auth_user_id IS NOT NULL)
);
CREATE TABLE roles (code text PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE permissions (code text PRIMARY KEY, description text NOT NULL);
CREATE TABLE role_permissions (role_code text REFERENCES roles, permission text REFERENCES permissions, PRIMARY KEY(role_code,permission));
CREATE TABLE login_events (id uuid PRIMARY KEY, staff_id uuid REFERENCES staff, result text NOT NULL, at_time timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP);

-- Event role and optional batch scope
CREATE TABLE assignments (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 staff_id uuid NOT NULL REFERENCES staff(id),
 role_code text NOT NULL REFERENCES roles(code),
 batch_year integer,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 CHECK((role_code='batch_coordinator')=(batch_year IS NOT NULL))
);
CREATE UNIQUE INDEX uq_assignments_staff_id_role_code ON assignments(event_id,staff_id,role_code) WHERE batch_year IS NULL;
CREATE UNIQUE INDEX uq_assignments_staff_id_role_code_batch_year ON assignments(event_id,staff_id,role_code,batch_year) WHERE batch_year IS NOT NULL;

-- Primary contact, including non-attending organizers
CREATE TABLE registration_groups (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 first_name text NOT NULL,
 last_name text NOT NULL,
 middle_name text,
 maiden_name text,
 suffix text,
 city text,
 batch_year integer NOT NULL CHECK(batch_year>=1948),
 email_cipher text,
 phone_cipher text,
 email_key text,
 reference text NOT NULL,
 source text NOT NULL CHECK(source IN ('online','admin','walk_in')),
 verified_at timestamptz,
 consent_version text NOT NULL,
 consented_at timestamptz NOT NULL,
 updates_opt_in boolean NOT NULL DEFAULT FALSE,
 staff_id uuid REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,reference)
);
CREATE INDEX registration_groups_ix0 ON registration_groups(event_id,email_key);

-- One person per event registration, never deduplicated by name alone
CREATE TABLE attendees (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 group_id uuid NOT NULL,
 is_organizer boolean NOT NULL DEFAULT FALSE,
 first_name text NOT NULL,
 last_name text NOT NULL,
 middle_name text,
 maiden_name text,
 suffix text,
 city text,
 batch_year integer NOT NULL CHECK(batch_year>=1948),
 email_cipher text,
 phone_cipher text,
 email_key text,
 match_key text NOT NULL,
 status text NOT NULL CHECK(status IN ('active','review','cancelled','merged')),
 merged_into uuid,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,group_id) REFERENCES registration_groups(event_id,id),
 FOREIGN KEY(event_id,merged_into) REFERENCES attendees(event_id,id),
 CHECK((status='merged')=(merged_into IS NOT NULL)),
 CHECK(merged_into IS NULL OR merged_into<>id)
);
CREATE INDEX attendees_ix0 ON attendees(event_id,batch_year,status);
CREATE INDEX attendees_ix1 ON attendees(event_id,match_key);
CREATE INDEX attendees_ix2 ON attendees(event_id,created_at);
CREATE INDEX attendees_ix3 ON attendees(event_id,group_id);
CREATE INDEX attendees_ix4 ON attendees(event_id,merged_into);
CREATE UNIQUE INDEX uq_attendees_group_id ON attendees(event_id,group_id) WHERE is_organizer AND status IN ('active','review');

-- Candidate pairs, ordered by UUID
CREATE TABLE duplicate_reviews (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 left_id uuid NOT NULL,
 right_id uuid NOT NULL,
 decision text NOT NULL CHECK(decision IN ('pending','distinct','merged')),
 reason text,
 staff_id uuid REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,left_id) REFERENCES attendees(event_id,id),
 FOREIGN KEY(event_id,right_id) REFERENCES attendees(event_id,id),
 CHECK(left_id<right_id),
 UNIQUE(event_id,left_id,right_id)
);
CREATE INDEX duplicate_reviews_ix0 ON duplicate_reviews(event_id,left_id);
CREATE INDEX duplicate_reviews_ix1 ON duplicate_reviews(event_id,right_id);

-- Revocable per-person admission tokens
CREATE TABLE passes (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 attendee_id uuid NOT NULL,
 token_hash text NOT NULL UNIQUE,
 token_cipher text NOT NULL,
 revoked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,attendee_id) REFERENCES attendees(event_id,id)
);
CREATE INDEX passes_ix0 ON passes(event_id,attendee_id);
CREATE UNIQUE INDEX uq_passes_attendee_id ON passes(event_id,attendee_id) WHERE revoked_at IS NULL;

-- Short-lived organizer email challenges
CREATE TABLE challenges (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 group_id uuid NOT NULL,
 secret_hash text NOT NULL,
 purpose text NOT NULL,
 attempts integer NOT NULL DEFAULT 0,
 expires_at timestamptz NOT NULL,
 used_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,group_id) REFERENCES registration_groups(event_id,id)
);
CREATE INDEX challenges_ix0 ON challenges(event_id,group_id);

-- Revocable, event-bound admin or organizer sessions
CREATE TABLE sessions (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 staff_id uuid REFERENCES staff(id),
 group_id uuid,
 token_hash text UNIQUE NOT NULL,
 last_seen timestamptz NOT NULL,
 expires_at timestamptz NOT NULL,
 revoked_at timestamptz,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,group_id) REFERENCES registration_groups(event_id,id),
 CHECK((staff_id IS NULL)<>(group_id IS NULL))
);
CREATE INDEX sessions_ix0 ON sessions(event_id,staff_id);
CREATE INDEX sessions_ix1 ON sessions(event_id,group_id);

-- Gate and service desk state
CREATE TABLE stations (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 label text NOT NULL,
 status text NOT NULL,
 lead text,
 updated_at timestamptz,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,label)
);

-- Actual arrival plus correction history
CREATE TABLE attendance (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 attendee_id uuid NOT NULL,
 station_id uuid NOT NULL,
 method text NOT NULL,
 arrived_at timestamptz NOT NULL,
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 void_at timestamptz,
 void_by uuid REFERENCES staff,
 reason text,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,attendee_id) REFERENCES attendees(event_id,id),
 FOREIGN KEY(event_id,station_id) REFERENCES stations(event_id,id),
 CHECK((void_at IS NULL AND void_by IS NULL) OR (void_at IS NOT NULL AND void_by IS NOT NULL AND length(trim(coalesce(reason,'')))>0))
);
CREATE INDEX attendance_ix0 ON attendance(event_id,arrived_at);
CREATE INDEX attendance_ix1 ON attendance(event_id,attendee_id);
CREATE INDEX attendance_ix2 ON attendance(event_id,station_id);
CREATE UNIQUE INDEX uq_attendance_attendee_id ON attendance(event_id,attendee_id) WHERE void_at IS NULL;

-- Catalog and bundle headers
CREATE TABLE products (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 code text NOT NULL,
 name text NOT NULL,
 category text NOT NULL,
 price bigint NOT NULL CHECK(price>0),
 listed boolean NOT NULL DEFAULT FALSE,
 description text,
 image_key text,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,code)
);

-- Physical variants and locked inventory counters
CREATE TABLE skus (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 product_id uuid NOT NULL,
 variant text NOT NULL,
 on_hand integer NOT NULL DEFAULT 0,
 reserved integer NOT NULL DEFAULT 0,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,product_id) REFERENCES products(event_id,id),
 UNIQUE(event_id,product_id,variant),
 CHECK(on_hand>=reserved AND reserved>=0)
);
CREATE INDEX skus_ix0 ON skus(event_id,product_id);

-- Physical product requirements per bundle
CREATE TABLE bundle_parts (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 bundle_id uuid NOT NULL,
 product_id uuid NOT NULL,
 qty integer NOT NULL CHECK(qty>0),
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,bundle_id) REFERENCES products(event_id,id),
 FOREIGN KEY(event_id,product_id) REFERENCES products(event_id,id),
 CHECK(bundle_id<>product_id),
 UNIQUE(event_id,bundle_id,product_id)
);
CREATE INDEX bundle_parts_ix0 ON bundle_parts(event_id,bundle_id);
CREATE INDEX bundle_parts_ix1 ON bundle_parts(event_id,product_id);

-- Single attendee per order and full payment only
CREATE TABLE orders (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 attendee_id uuid NOT NULL,
 number text NOT NULL,
 total bigint NOT NULL CHECK(total>0),
 ready_at timestamptz,
 ready_by uuid REFERENCES staff,
 cancelled_at timestamptz,
 cancelled_by uuid REFERENCES staff,
 reason text,
 staff_id uuid REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,attendee_id) REFERENCES attendees(event_id,id),
 UNIQUE(event_id,number),
 UNIQUE(event_id,id,total),
 CHECK((ready_at IS NULL)=(ready_by IS NULL)),
 CHECK((cancelled_at IS NULL)=(cancelled_by IS NULL))
);
CREATE INDEX orders_ix0 ON orders(event_id,created_at);
CREATE INDEX orders_ix1 ON orders(event_id,attendee_id);

-- Snapshot the purchased item and price
CREATE TABLE order_lines (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 product_id uuid NOT NULL,
 label text NOT NULL,
 unit_price bigint NOT NULL CHECK(unit_price>0),
 qty integer NOT NULL CHECK(qty>0),
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,order_id) REFERENCES orders(event_id,id),
 FOREIGN KEY(event_id,product_id) REFERENCES products(event_id,id),
 UNIQUE(event_id,order_id,id)
);
CREATE INDEX order_lines_ix0 ON order_lines(event_id,order_id);
CREATE INDEX order_lines_ix1 ON order_lines(event_id,product_id);

-- Order components with cumulative quantity handed over
CREATE TABLE allocations (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 line_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 qty integer NOT NULL CHECK(qty>0),
 released integer NOT NULL DEFAULT 0 CHECK(released BETWEEN 0 AND qty),
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,sku_id) REFERENCES skus(event_id,id),
 FOREIGN KEY(event_id,order_id,line_id) REFERENCES order_lines(event_id,order_id,id),
 UNIQUE(event_id,line_id,sku_id),
 UNIQUE(event_id,order_id,id)
);
CREATE INDEX allocations_ix0 ON allocations(event_id,sku_id);

-- Full manual collection and reversal evidence
CREATE TABLE payments (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 amount bigint NOT NULL CHECK(amount>0),
 method text NOT NULL CHECK(method IN ('cash','gcash','bank')),
 reference text,
 paid_at timestamptz NOT NULL,
 received_by uuid NOT NULL REFERENCES staff,
 reversed_at timestamptz,
 reversed_by uuid REFERENCES staff,
 reason text,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,order_id,amount) REFERENCES orders(event_id,id,total),
 CHECK(method='cash' OR length(trim(coalesce(reference,'')))>0),
 CHECK((reversed_at IS NULL AND reversed_by IS NULL) OR (reversed_at IS NOT NULL AND reversed_by IS NOT NULL AND length(trim(coalesce(reason,'')))>0))
);
CREATE INDEX payments_ix0 ON payments(event_id,paid_at);
CREATE INDEX payments_ix1 ON payments(event_id,received_by);
CREATE INDEX payments_ix2 ON payments(event_id,order_id);
CREATE UNIQUE INDEX uq_payments_order_id ON payments(event_id,order_id) WHERE reversed_at IS NULL;
CREATE UNIQUE INDEX uq_payments_method_reference ON payments(event_id,method,reference) WHERE method<>'cash' AND reversed_at IS NULL;

-- Verified recipient and handover operator
CREATE TABLE releases (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 received_by text NOT NULL,
 released_by uuid NOT NULL REFERENCES staff,
 released_at timestamptz NOT NULL,
 undo_at timestamptz,
 undo_by uuid REFERENCES staff,
 reason text,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,order_id) REFERENCES orders(event_id,id),
 UNIQUE(event_id,order_id,id),
 CHECK((undo_at IS NULL AND undo_by IS NULL) OR (undo_at IS NOT NULL AND undo_by IS NOT NULL AND length(trim(coalesce(reason,'')))>0))
);
CREATE INDEX releases_ix0 ON releases(event_id,order_id);

-- Quantities per handover
CREATE TABLE release_lines (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 order_id uuid NOT NULL,
 release_id uuid NOT NULL,
 allocation_id uuid NOT NULL,
 qty integer NOT NULL CHECK(qty>0),
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,order_id,release_id) REFERENCES releases(event_id,order_id,id),
 FOREIGN KEY(event_id,order_id,allocation_id) REFERENCES allocations(event_id,order_id,id),
 UNIQUE(event_id,release_id,allocation_id)
);

-- Append-only inventory deltas for reconciliation
CREATE TABLE stock_movements (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 sku_id uuid NOT NULL,
 order_id uuid,
 delta_hand integer NOT NULL,
 delta_reserved integer NOT NULL,
 reason text NOT NULL,
 staff_id uuid REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,sku_id) REFERENCES skus(event_id,id),
 FOREIGN KEY(event_id,order_id) REFERENCES orders(event_id,id),
 CHECK(delta_hand<>0 OR delta_reserved<>0)
);
CREATE INDEX stock_movements_ix0 ON stock_movements(event_id,sku_id);
CREATE INDEX stock_movements_ix1 ON stock_movements(event_id,order_id);

-- Per cashier and PHT business date, retain every count
CREATE TABLE cash_counts (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 cashier_id uuid NOT NULL REFERENCES staff,
 business_day date NOT NULL,
 expected bigint NOT NULL,
 counted bigint NOT NULL CHECK(counted>=0),
 note text,
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id)
);
CREATE INDEX cash_counts_ix0 ON cash_counts(event_id,cashier_id,business_day);

-- Available prize units
CREATE TABLE prizes (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 name text NOT NULL,
 sponsor text,
 category text,
 qty integer NOT NULL CHECK(qty>0),
 hidden boolean NOT NULL DEFAULT FALSE,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id)
);

-- Immutable raffle rule and eligible pool snapshots
CREATE TABLE draws (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 prize_id uuid NOT NULL,
 rules jsonb NOT NULL,
 pool jsonb NOT NULL,
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,prize_id) REFERENCES prizes(event_id,id)
);
CREATE INDEX draws_ix0 ON draws(event_id,prize_id);

-- Winners, pickup and absence history
CREATE TABLE awards (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 draw_id uuid NOT NULL,
 attendee_id uuid NOT NULL,
 claimed_at timestamptz,
 claimed_by uuid REFERENCES staff,
 void_at timestamptz,
 void_by uuid REFERENCES staff,
 reason text,
 replaces uuid,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,draw_id) REFERENCES draws(event_id,id),
 FOREIGN KEY(event_id,attendee_id) REFERENCES attendees(event_id,id),
 FOREIGN KEY(event_id,replaces) REFERENCES awards(event_id,id),
 UNIQUE(event_id,draw_id,attendee_id),
 UNIQUE(event_id,replaces),
 CHECK(claimed_at IS NULL OR void_at IS NULL),
 CHECK((claimed_at IS NULL)=(claimed_by IS NULL)),
 CHECK((void_at IS NULL)=(void_by IS NULL))
);
CREATE INDEX awards_ix0 ON awards(event_id,draw_id);
CREATE INDEX awards_ix1 ON awards(event_id,attendee_id);
CREATE INDEX awards_ix2 ON awards(event_id,replaces);

-- CMS section and position
CREATE TABLE content_items (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 section text NOT NULL,
 position integer NOT NULL,
 archived_at timestamptz,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id)
);

-- Sanitized content revisions and publication windows
CREATE TABLE content_versions (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 item_id uuid NOT NULL,
 revision integer NOT NULL,
 payload jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('draft','scheduled','live','retired')),
 publish_at timestamptz,
 ends_at timestamptz,
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,item_id) REFERENCES content_items(event_id,id),
 UNIQUE(event_id,item_id,revision),
 CHECK(ends_at IS NULL OR ends_at>publish_at),
 CHECK(state<>'scheduled' OR publish_at IS NOT NULL)
);
CREATE INDEX content_versions_ix0 ON content_versions(event_id,state,publish_at);
CREATE INDEX content_versions_ix1 ON content_versions(event_id,item_id);
CREATE UNIQUE INDEX uq_content_versions_item_id ON content_versions(event_id,item_id) WHERE state='live';

-- Public-safe live scene state
CREATE TABLE display_state (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 scene text NOT NULL,
 payload jsonb NOT NULL,
 version integer NOT NULL DEFAULT 1,
 staff_id uuid NOT NULL REFERENCES staff(id),
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id)
);

-- Editable message templates
CREATE TABLE mail_templates (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 kind text NOT NULL,
 subject text NOT NULL,
 body text NOT NULL,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,kind)
);

-- Draft or approved message snapshot
CREATE TABLE campaigns (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 template_id uuid,
 subject text NOT NULL,
 body text NOT NULL,
 audience jsonb NOT NULL,
 attach_pass boolean NOT NULL,
 state text NOT NULL,
 send_at timestamptz,
 approved_by uuid REFERENCES staff,
 approved_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,template_id) REFERENCES mail_templates(event_id,id)
);
CREATE INDEX campaigns_ix0 ON campaigns(event_id,state,send_at);
CREATE INDEX campaigns_ix1 ON campaigns(event_id,template_id);

-- Per-recipient delivery attempts and skips
CREATE TABLE deliveries (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 campaign_id uuid NOT NULL,
 attendee_id uuid,
 group_id uuid,
 contact_hash text NOT NULL,
 snapshot_cipher text NOT NULL,
 state text NOT NULL,
 reason text,
 provider_ref text,
 attempts integer NOT NULL DEFAULT 0,
 sent_at timestamptz,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,campaign_id) REFERENCES campaigns(event_id,id),
 FOREIGN KEY(event_id,attendee_id) REFERENCES attendees(event_id,id),
 FOREIGN KEY(event_id,group_id) REFERENCES registration_groups(event_id,id),
 UNIQUE(event_id,campaign_id,contact_hash),
 CHECK((attendee_id IS NULL)<>(group_id IS NULL))
);
CREATE INDEX deliveries_ix0 ON deliveries(event_id,campaign_id);
CREATE INDEX deliveries_ix1 ON deliveries(event_id,attendee_id);
CREATE INDEX deliveries_ix2 ON deliveries(event_id,group_id);

-- Checklist, incident, handover and status records
CREATE TABLE operations (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('check','incident','handover','station_update')),
 station_id uuid,
 title text NOT NULL,
 owner_label text,
 priority text,
 status text NOT NULL,
 note text,
 staff_id uuid NOT NULL REFERENCES staff(id),
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,station_id) REFERENCES stations(event_id,id)
);
CREATE INDEX operations_ix0 ON operations(event_id,kind,status);
CREATE INDEX operations_ix1 ON operations(event_id,station_id);

-- Append-only actor and change trail
CREATE TABLE audit_log (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 staff_id uuid REFERENCES staff(id),
 group_id uuid,
 action text NOT NULL,
 target_type text NOT NULL,
 target_id uuid,
 request_id uuid NOT NULL,
 details jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(event_id,id),
 FOREIGN KEY(event_id,group_id) REFERENCES registration_groups(event_id,id)
);
CREATE INDEX audit_log_ix0 ON audit_log(event_id,created_at);
CREATE INDEX audit_log_ix1 ON audit_log(event_id,target_type,target_id);
CREATE INDEX audit_log_ix2 ON audit_log(event_id,group_id);

-- Replay protection per authenticated subject or guest session
CREATE TABLE requests (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 scope_key text NOT NULL,
 request_key text NOT NULL,
 body_hash text NOT NULL,
 result jsonb,
 expires_at timestamptz NOT NULL,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,scope_key,request_key)
);

-- Committed jobs with lease and retry
CREATE TABLE outbox (
 event_id uuid NOT NULL REFERENCES events(id),
 id uuid NOT NULL,
 topic text NOT NULL,
 dedupe_key text NOT NULL,
 payload jsonb NOT NULL,
 available_at timestamptz NOT NULL,
 lease_until timestamptz,
 completed_at timestamptz,
 attempts integer NOT NULL DEFAULT 0,
 last_error text,
 PRIMARY KEY(event_id,id),
 UNIQUE(event_id,dedupe_key)
);
CREATE INDEX outbox_ix0 ON outbox(event_id,completed_at,available_at);

CREATE VIEW v_order_status AS
SELECT o.event_id,o.id AS order_id,o.attendee_id,o.total,
 CASE WHEN o.cancelled_at IS NOT NULL THEN 'cancelled' WHEN p.id IS NULL THEN 'unpaid' ELSE 'paid' END AS payment,
 CASE WHEN p.id IS NULL OR o.cancelled_at IS NOT NULL THEN NULL
 WHEN a.qty>0 AND a.qty=a.taken THEN 'claimed' WHEN a.taken>0 THEN 'partial'
 WHEN o.ready_at IS NOT NULL THEN 'ready' ELSE 'unclaimed' END AS pickup,
 p.paid_at,p.received_by
FROM orders o LEFT JOIN payments p ON p.event_id=o.event_id AND p.order_id=o.id AND p.reversed_at IS NULL
LEFT JOIN (SELECT event_id,order_id,sum(qty) AS qty,sum(released) AS taken FROM allocations GROUP BY event_id,order_id) a
 ON a.event_id=o.event_id AND a.order_id=o.id;
CREATE VIEW v_batches AS
SELECT a.event_id,a.batch_year,count(*) AS registered,count(h.id) AS present_count FROM attendees a
LEFT JOIN attendance h ON h.event_id=a.event_id AND h.attendee_id=a.id AND h.void_at IS NULL
WHERE a.status='active' GROUP BY a.event_id,a.batch_year;
ALTER TABLE staff ADD CONSTRAINT staff_auth_link FOREIGN KEY(auth_user_id) REFERENCES auth.users(id) ON DELETE RESTRICT;
ALTER VIEW v_batches SET (security_invoker = true);
ALTER VIEW v_order_status SET (security_invoker = true);
INSERT INTO permissions VALUES
 ('monitor','Control live event monitor'),
 ('dashboard','Event dashboard'),
 ('registrations','View alumni records'),
 ('edit','Manage registrations'),
 ('contact','View contact details'),
 ('batch','Assigned batch only'),
 ('check','Check in attendees'),
 ('undo','Correct attendance'),
 ('orders','View orders'),
 ('create','Create and cancel orders'),
 ('pay','Record payments'),
 ('reverse','Reverse payments'),
 ('release','Prepare and release items'),
 ('return','Reverse releases'),
 ('stock','Manage products and stock'),
 ('own','Own collections'),
 ('all','All collections'),
 ('raffle','Manage raffle draws'),
 ('content','Edit website content'),
 ('reports','All event reports'),
 ('logs','Read activity log'),
 ('users','Manage users and roles'),
 ('settings','Manage event configuration'),
 ('communication','Manage communications'),
 ('operations','Coordinate event day');
INSERT INTO roles VALUES
 ('super_administrator','Super Administrator'),
 ('event_administrator','Event Administrator'),
 ('registration_committee','Registration Committee'),
 ('attendance_committee','Attendance Committee'),
 ('cashier','Cashier'),
 ('releasing_committee','Releasing Committee'),
 ('raffle_committee','Raffle Committee'),
 ('content_manager','Content Manager'),
 ('batch_coordinator','Batch Coordinator'),
 ('auditor','Auditor');
INSERT INTO role_permissions VALUES
 ('super_administrator','monitor'),
 ('super_administrator','dashboard'),
 ('super_administrator','registrations'),
 ('super_administrator','edit'),
 ('super_administrator','contact'),
 ('super_administrator','batch'),
 ('super_administrator','check'),
 ('super_administrator','undo'),
 ('super_administrator','orders'),
 ('super_administrator','create'),
 ('super_administrator','pay'),
 ('super_administrator','reverse'),
 ('super_administrator','release'),
 ('super_administrator','return'),
 ('super_administrator','stock'),
 ('super_administrator','own'),
 ('super_administrator','all'),
 ('super_administrator','raffle'),
 ('super_administrator','content'),
 ('super_administrator','reports'),
 ('super_administrator','logs'),
 ('super_administrator','users'),
 ('super_administrator','settings'),
 ('super_administrator','communication'),
 ('super_administrator','operations'),
 ('event_administrator','monitor'),
 ('event_administrator','dashboard'),
 ('event_administrator','registrations'),
 ('event_administrator','edit'),
 ('event_administrator','contact'),
 ('event_administrator','check'),
 ('event_administrator','undo'),
 ('event_administrator','orders'),
 ('event_administrator','create'),
 ('event_administrator','pay'),
 ('event_administrator','reverse'),
 ('event_administrator','release'),
 ('event_administrator','return'),
 ('event_administrator','stock'),
 ('event_administrator','own'),
 ('event_administrator','all'),
 ('event_administrator','raffle'),
 ('event_administrator','content'),
 ('event_administrator','reports'),
 ('event_administrator','logs'),
 ('event_administrator','communication'),
 ('event_administrator','operations'),
 ('registration_committee','registrations'),
 ('registration_committee','edit'),
 ('registration_committee','contact'),
 ('attendance_committee','check'),
 ('attendance_committee','undo'),
 ('cashier','orders'),
 ('cashier','create'),
 ('cashier','pay'),
 ('cashier','own'),
 ('releasing_committee','orders'),
 ('releasing_committee','release'),
 ('raffle_committee','raffle'),
 ('content_manager','content'),
 ('content_manager','monitor'),
 ('batch_coordinator','batch'),
 ('auditor','dashboard'),
 ('auditor','registrations'),
 ('auditor','orders'),
 ('auditor','all'),
 ('auditor','reports'),
 ('auditor','logs');
INSERT INTO events(id,slug,title,venue,starts_at,host_batch,host_label,max_batch,state,settings)
VALUES ('10000000-0000-4000-8000-000000000001','homecoming-2027','74th Grand Alumni Homecoming','Saint Peter’s College of Toril','2027-05-16T15:00:00+08:00',2002,'DosMildos',2027,'draft','{"theme":"Mindanaoan","slogan":"MANAGLAHI MAN ANG DALAN, USA’G GIGIKANAN.","admission_centavos":0,"classmate_limit":10,"low_stock":5,"require_checkin":true,"repeat_winners":false,"online":false,"walk":false,"gate":false,"sales":false,"draw":false,"wall":false,"mail_mode":"capture","time_unconfirmed":true}');
INSERT INTO products(event_id,id,code,name,category,price,description) VALUES
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','SPCT-01','Complete bundle','Bundles',500000,'Embroidered cap, cotton T-shirt, stainless steel bottle, canvas tote and golf umbrella.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','SPCT-02','Campus bundle','Bundles',300000,'Lidded stainless steel tumbler, cotton T-shirt and canvas tote.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','SPCT-03','Everyday bundle','Bundles',250000,'Cotton T-shirt, foldable umbrella and canvas tote.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004','SPCT-04','Embroidered cap','Accessories',100000,'Navy cap with embroidered SPCT lettering.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000005','SPCT-05','Cotton T-shirt','Apparel',150000,'Black cotton tee with the SPCT varsity print.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000006','SPCT-06','Sports tumbler','Accessories',100000,'Black stainless steel bottle with a loop and flip spout.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000007','SPCT-07','Canvas tote','Accessories',100000,'Natural canvas with navy handles and base.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000008','SPCT-08','Foldable umbrella','Accessories',100000,'Compact umbrella with a matching sleeve.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000009','SPCT-09','Travel tumbler','Accessories',100000,'Black tumbler with a stainless steel rim and lid.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000010','SPCT-10','Golf umbrella','Accessories',100000,'Full-size navy umbrella with SPCT lettering.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000011','SPCT-11','Hoodie','Apparel',250000,'Black pullover with a varsity print and front pocket.'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000012','SPCT-12','Corporate jacket','Apparel',250000,'Black zip-up jacket with a small chest mark.');
INSERT INTO bundle_parts(event_id,id,bundle_id,product_id,qty) VALUES
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000100','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000004',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000101','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000005',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000102','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000006',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000103','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000007',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000104','20000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000010',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000105','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000009',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000106','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000005',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000107','20000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000007',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000108','20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000005',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000109','20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000008',1),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000110','20000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000007',1);
INSERT INTO skus(event_id,id,product_id,variant) VALUES
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000200','20000000-0000-4000-8000-000000000004','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000201','20000000-0000-4000-8000-000000000005','XS'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000202','20000000-0000-4000-8000-000000000005','S'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000203','20000000-0000-4000-8000-000000000005','M'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000204','20000000-0000-4000-8000-000000000005','L'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000205','20000000-0000-4000-8000-000000000005','XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000206','20000000-0000-4000-8000-000000000005','2XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000207','20000000-0000-4000-8000-000000000005','3XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000208','20000000-0000-4000-8000-000000000006','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000209','20000000-0000-4000-8000-000000000007','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000210','20000000-0000-4000-8000-000000000008','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000211','20000000-0000-4000-8000-000000000009','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000212','20000000-0000-4000-8000-000000000010','Standard'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000213','20000000-0000-4000-8000-000000000011','XS'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000214','20000000-0000-4000-8000-000000000011','S'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000215','20000000-0000-4000-8000-000000000011','M'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000216','20000000-0000-4000-8000-000000000011','L'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000217','20000000-0000-4000-8000-000000000011','XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000218','20000000-0000-4000-8000-000000000011','2XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000219','20000000-0000-4000-8000-000000000011','3XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000220','20000000-0000-4000-8000-000000000012','XS'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000221','20000000-0000-4000-8000-000000000012','S'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000222','20000000-0000-4000-8000-000000000012','M'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000223','20000000-0000-4000-8000-000000000012','L'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000224','20000000-0000-4000-8000-000000000012','XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000225','20000000-0000-4000-8000-000000000012','2XL'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000226','20000000-0000-4000-8000-000000000012','3XL');
INSERT INTO stations(event_id,id,label,status) VALUES
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000300','Main entrance','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000301','Gate 2','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000302','Walk-in desk','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000303','Cashier','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000304','Merchandise pickup','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000305','Raffle desk','Unverified'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000306','Stage & display','Unverified');
REVOKE ALL ON ALL TABLES IN SCHEMA spct_private FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA spct_private TO spct_runtime;
GRANT INSERT, UPDATE ON events,staff,registration_groups,attendees,duplicate_reviews,passes,challenges,sessions,stations,attendance,products,skus,bundle_parts,orders,allocations,payments,releases,prizes,awards,content_items,content_versions,display_state,mail_templates,campaigns,deliveries,operations,requests,outbox TO spct_runtime;
GRANT INSERT ON login_events,order_lines,release_lines,stock_movements,cash_counts,draws,audit_log TO spct_runtime;
GRANT INSERT, DELETE ON assignments TO spct_runtime;
GRANT DELETE ON challenges,sessions,requests TO spct_runtime;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
CREATE POLICY events_runtime ON events TO spct_runtime USING (id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_runtime ON staff TO spct_runtime USING (true) WITH CHECK (true);
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY roles_runtime ON roles TO spct_runtime USING (true) WITH CHECK (true);
ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY permissions_runtime ON permissions TO spct_runtime USING (true) WITH CHECK (true);
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY role_permissions_runtime ON role_permissions TO spct_runtime USING (true) WITH CHECK (true);
ALTER TABLE login_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY login_events_runtime ON login_events TO spct_runtime USING (true) WITH CHECK (true);
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignments_runtime ON assignments TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE registration_groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY registration_groups_runtime ON registration_groups TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE attendees ENABLE ROW LEVEL SECURITY;
CREATE POLICY attendees_runtime ON attendees TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE duplicate_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY duplicate_reviews_runtime ON duplicate_reviews TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE passes ENABLE ROW LEVEL SECURITY;
CREATE POLICY passes_runtime ON passes TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE challenges ENABLE ROW LEVEL SECURITY;
CREATE POLICY challenges_runtime ON challenges TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessions_runtime ON sessions TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE stations ENABLE ROW LEVEL SECURITY;
CREATE POLICY stations_runtime ON stations TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY attendance_runtime ON attendance TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY products_runtime ON products TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE skus ENABLE ROW LEVEL SECURITY;
CREATE POLICY skus_runtime ON skus TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE bundle_parts ENABLE ROW LEVEL SECURITY;
CREATE POLICY bundle_parts_runtime ON bundle_parts TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY orders_runtime ON orders TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE order_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY order_lines_runtime ON order_lines TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE allocations ENABLE ROW LEVEL SECURITY;
CREATE POLICY allocations_runtime ON allocations TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY payments_runtime ON payments TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE releases ENABLE ROW LEVEL SECURITY;
CREATE POLICY releases_runtime ON releases TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE release_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY release_lines_runtime ON release_lines TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_movements_runtime ON stock_movements TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE cash_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY cash_counts_runtime ON cash_counts TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE prizes ENABLE ROW LEVEL SECURITY;
CREATE POLICY prizes_runtime ON prizes TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE draws ENABLE ROW LEVEL SECURITY;
CREATE POLICY draws_runtime ON draws TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE awards ENABLE ROW LEVEL SECURITY;
CREATE POLICY awards_runtime ON awards TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY content_items_runtime ON content_items TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE content_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY content_versions_runtime ON content_versions TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE display_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY display_state_runtime ON display_state TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE mail_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY mail_templates_runtime ON mail_templates TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY campaigns_runtime ON campaigns TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY deliveries_runtime ON deliveries TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE operations ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_runtime ON operations TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_log_runtime ON audit_log TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY requests_runtime ON requests TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);
ALTER TABLE outbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY outbox_runtime ON outbox TO spct_runtime USING (event_id=nullif(current_setting('spct.event_id',true),'')::uuid) WITH CHECK (event_id=nullif(current_setting('spct.event_id',true),'')::uuid);

-- Resolve a public event slug before a scoped transaction. No contact data is returned.
CREATE FUNCTION spct_private.resolve_event(text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$ SELECT id FROM spct_private.events WHERE slug=$1 $$;
REVOKE ALL ON FUNCTION spct_private.resolve_event(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION spct_private.resolve_event(text) TO spct_runtime;
COMMIT;
