-- =============================================================================
-- PostgreSQL 16 + PostGIS 3.4 Initialization Script
-- Runs automatically on first container boot via /docker-entrypoint-initdb.d/
-- =============================================================================

-- 1. Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 2. Read application DB role credentials from container env (with dev defaults)
\set db_app_user 'app_user'
\set db_app_password 'app_user_dev_password'
\getenv db_app_user DB_APP_USER
\getenv db_app_password DB_APP_PASSWORD

SELECT set_config('app_init.user', COALESCE(NULLIF(:'db_app_user', ''), 'app_user'), false);
SELECT set_config('app_init.password', COALESCE(NULLIF(:'db_app_password', ''), 'app_user_dev_password'), false);

-- 3. Create non-privileged application role WITHOUT BYPASSRLS so PostgreSQL RLS
--    policies are strictly enforced on every authenticated API transaction.
DO $$
DECLARE
    v_user TEXT := current_setting('app_init.user');
    v_password TEXT := current_setting('app_init.password');
    v_db TEXT := current_database();
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = v_user) THEN
        EXECUTE format(
            'CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD %L',
            v_user,
            v_password
        );
    ELSE
        EXECUTE format(
            'ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD %L',
            v_user,
            v_password
        );
    END IF;

    -- Restrict public schema creation and grant least-privilege runtime access
    EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', v_db, v_user);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', v_user);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', v_user);
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', v_user);

    -- Ensure future tables/sequences created by migrations (run as POSTGRES_USER)
    -- are accessible by app_user while remaining owned by POSTGRES_USER.
    EXECUTE format(
        'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I',
        v_user
    );
    EXECUTE format(
        'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I',
        v_user
    );
END
$$;
