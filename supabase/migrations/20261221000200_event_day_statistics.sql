-- Milestone E load rehearsal (server/pg/load.pg.ts): with 2,000 arrivals and planner statistics from
-- before the doors opened, the live monitor's counts took 230 ms per query (1.1 s per snapshot): the
-- planner believed attendance was empty and chose a nested loop. Analysed, the same query took 0.9 ms.
-- Autovacuum analyses a table after 50 rows plus 10% have changed, at most once a minute; on event day
-- attendance grows from nothing in minutes, so these tables are analysed far sooner. Settings only:
-- no data or behaviour changes. Run ANALYZE by hand after any bulk import or restore (Operations.md).
BEGIN;
SET LOCAL search_path = spct_private, pg_catalog;

ALTER TABLE attendance SET (autovacuum_analyze_threshold = 25, autovacuum_analyze_scale_factor = 0.02);
ALTER TABLE attendees SET (autovacuum_analyze_threshold = 50, autovacuum_analyze_scale_factor = 0.02);
ALTER TABLE passes SET (autovacuum_analyze_threshold = 50, autovacuum_analyze_scale_factor = 0.02);
ALTER TABLE registration_groups SET (autovacuum_analyze_threshold = 50, autovacuum_analyze_scale_factor = 0.02);
ALTER TABLE orders SET (autovacuum_analyze_threshold = 25, autovacuum_analyze_scale_factor = 0.05);
ALTER TABLE allocations SET (autovacuum_analyze_threshold = 25, autovacuum_analyze_scale_factor = 0.05);
ALTER TABLE audit_log SET (autovacuum_analyze_threshold = 100, autovacuum_analyze_scale_factor = 0.05);

COMMIT;
