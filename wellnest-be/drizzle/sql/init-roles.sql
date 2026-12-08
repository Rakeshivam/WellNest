-- Creates the least-privilege runtime role used by wellnest-be in local Postgres.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'wellnest_app') THEN
    CREATE ROLE wellnest_app LOGIN PASSWORD 'wellnest_app_dev_password' NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;
