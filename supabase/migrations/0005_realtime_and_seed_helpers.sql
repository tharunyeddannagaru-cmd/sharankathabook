-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0005: Default Settings & Realtime Publication
-- ============================================================================

-- Ensure singleton admin_settings row exists
insert into public.admin_settings (
  global_auto_assign_enabled,
  whatsapp_enabled,
  max_whatsapp_retries,
  require_photo_before_done
)
select true, false, 3, true
where not exists (select 1 from public.admin_settings);

-- Enable Supabase Realtime on live production tables
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'assignments'
  ) then
    alter publication supabase_realtime add table public.assignments;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'worker_assignment_queues'
  ) then
    alter publication supabase_realtime add table public.worker_assignment_queues;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'workers'
  ) then
    alter publication supabase_realtime add table public.workers;
  end if;
end $$;
