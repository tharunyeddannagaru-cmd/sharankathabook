-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0006: Schema & Role Privileges (RLS-Safe)
-- ============================================================================
-- Grants PostgreSQL schema/table/sequence/function privileges to Supabase roles.
-- Row Level Security (RLS) from Migration 0003 remains enforced for authenticated
-- and anon roles; service_role bypasses RLS strictly on the server.
-- ============================================================================

grant usage on schema public to postgres, anon, authenticated, service_role;

grant all privileges on all tables in schema public to postgres, service_role;
grant all privileges on all sequences in schema public to postgres, service_role;
grant all privileges on all routines in schema public to postgres, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated, service_role;

alter default privileges in schema public
  grant all on tables to postgres, service_role;

alter default privileges in schema public
  grant all on sequences to postgres, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;

alter default privileges in schema public
  grant usage, select on sequences to authenticated;
