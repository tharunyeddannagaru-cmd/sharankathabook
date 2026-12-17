-- ============================================================================
-- SHARAN KATHA BOOK - Seed Reference (No Hardcoded Passwords)
-- ============================================================================
-- 1. Create the primary Admin user in Supabase Auth Dashboard (or Admin API).
-- 2. Insert their profile row replacing <ADMIN_AUTH_USER_UUID> below:
--
-- insert into public.profiles (id, role, full_name, username, is_active)
-- values ('<ADMIN_AUTH_USER_UUID>', 'admin', 'Sharan Katha Admin', 'admin', true)
-- on conflict (id) do update set role = 'admin', is_active = true;
--
-- 3. Log into /admin/workers as Admin and provision Worker 01 - Worker 11
--    (Loom 01 - Loom 11) with secure individual passwords.
-- ============================================================================

insert into public.admin_settings (
  global_auto_assign_enabled,
  whatsapp_enabled,
  max_whatsapp_retries,
  require_photo_before_done
)
select true, false, 3, true
where not exists (select 1 from public.admin_settings);
