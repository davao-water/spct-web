-- Run ONCE in the SQL Editor of the cloud development project, after the migrations.
-- Not a migration on purpose: it carries a password, which never belongs in git.
-- Replace the password with SPCT_API_DB_PASSWORD from `node scripts/spct-keys.ts`.
--
-- The Edge API (and local development against the cloud database) connects as this login.
-- NOINHERIT: it holds no privileges of its own; each transaction must SET LOCAL ROLE spct_runtime,
-- which the API does first. No schema ownership, no BYPASSRLS, no membership in browser roles.
CREATE ROLE spct_api LOGIN NOINHERIT NOBYPASSRLS PASSWORD 'replace-with-SPCT_API_DB_PASSWORD';
GRANT spct_runtime TO spct_api;

-- Check: should list spct_runtime only.
SELECT r.rolname FROM pg_auth_members m JOIN pg_roles r ON r.oid = m.roleid
WHERE m.member = 'spct_api'::regrole;
