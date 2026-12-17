-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0003: Row Level Security & Storage Policies
-- ============================================================================

-- Security Helper Functions
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.is_active = true
  );
$$;

create or replace function public.current_worker_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select w.id
  from public.workers w
  join public.profiles p on p.id = w.profile_id
  where w.profile_id = auth.uid()
    and w.is_active = true
    and p.is_active = true
  limit 1;
$$;

-- Enable RLS on all 14 tables
alter table public.profiles enable row level security;
alter table public.workers enable row level security;
alter table public.colour_combinations enable row level security;
alter table public.saree_designs enable row level security;
alter table public.saree_reference_images enable row level security;
alter table public.assignments enable row level security;
alter table public.worker_assignment_queues enable row level security;
alter table public.production_logs enable row level security;
alter table public.completion_photos enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_logs enable row level security;
alter table public.production_history enable row level security;
alter table public.admin_settings enable row level security;
alter table public.audit_logs enable row level security;

-- 1. profiles policies
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles_admin_all"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- 2. workers policies
create policy "workers_select_own_or_admin"
  on public.workers for select
  using (profile_id = auth.uid() or public.is_admin());

create policy "workers_admin_all"
  on public.workers for all
  using (public.is_admin())
  with check (public.is_admin());

-- 3. colour_combinations policies
create policy "combinations_select_authenticated"
  on public.colour_combinations for select
  using (auth.uid() is not null);

create policy "combinations_admin_write"
  on public.colour_combinations for all
  using (public.is_admin())
  with check (public.is_admin());

-- 4. saree_designs policies
create policy "designs_select_authenticated"
  on public.saree_designs for select
  using (auth.uid() is not null);

create policy "designs_admin_write"
  on public.saree_designs for all
  using (public.is_admin())
  with check (public.is_admin());

-- 5. saree_reference_images policies
create policy "ref_images_select_authenticated"
  on public.saree_reference_images for select
  using (auth.uid() is not null);

create policy "ref_images_admin_write"
  on public.saree_reference_images for all
  using (public.is_admin())
  with check (public.is_admin());

-- 6. assignments policies (workers can only read their own; no direct worker UPDATE)
create policy "assignments_select_own_or_admin"
  on public.assignments for select
  using (worker_id = public.current_worker_id() or public.is_admin());

create policy "assignments_admin_write"
  on public.assignments for all
  using (public.is_admin())
  with check (public.is_admin());

-- 7. worker_assignment_queues policies
create policy "queues_select_own_or_admin"
  on public.worker_assignment_queues for select
  using (worker_id = public.current_worker_id() or public.is_admin());

create policy "queues_admin_write"
  on public.worker_assignment_queues for all
  using (public.is_admin())
  with check (public.is_admin());

-- 8. production_logs policies
create policy "prod_logs_select_own_or_admin"
  on public.production_logs for select
  using (worker_id = public.current_worker_id() or public.is_admin());

create policy "prod_logs_admin_insert"
  on public.production_logs for insert
  with check (public.is_admin());

-- 9. completion_photos policies
create policy "photos_select_own_or_admin"
  on public.completion_photos for select
  using (worker_id = public.current_worker_id() or public.is_admin());

create policy "photos_worker_insert_own"
  on public.completion_photos for insert
  with check (
    worker_id = public.current_worker_id()
    and uploaded_by = auth.uid()
  );

create policy "photos_admin_all"
  on public.completion_photos for all
  using (public.is_admin())
  with check (public.is_admin());

-- 10. notifications policies
create policy "notifications_select_own_or_admin"
  on public.notifications for select
  using (recipient_profile_id = auth.uid() or public.is_admin());

create policy "notifications_update_own_read"
  on public.notifications for update
  using (recipient_profile_id = auth.uid() or public.is_admin())
  with check (recipient_profile_id = auth.uid() or public.is_admin());

create policy "notifications_admin_insert"
  on public.notifications for insert
  with check (public.is_admin());

-- 11. notification_logs policies (Admin only)
create policy "notification_logs_admin_all"
  on public.notification_logs for all
  using (public.is_admin())
  with check (public.is_admin());

-- 12. production_history policies (Immutable permanent archive)
create policy "history_select_own_or_admin"
  on public.production_history for select
  using (worker_id = public.current_worker_id() or public.is_admin());

create policy "history_admin_insert_update_verification"
  on public.production_history for insert
  with check (public.is_admin());

create policy "history_admin_update_verification"
  on public.production_history for update
  using (public.is_admin())
  with check (public.is_admin());

-- 13. admin_settings policies
create policy "settings_select_authenticated"
  on public.admin_settings for select
  using (auth.uid() is not null);

create policy "settings_admin_write"
  on public.admin_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- 14. audit_logs policies (Admin read & append)
create policy "audit_logs_admin_select"
  on public.audit_logs for select
  using (public.is_admin());

create policy "audit_logs_admin_insert"
  on public.audit_logs for insert
  with check (public.is_admin());

-- ============================================================================
-- Storage Buckets & RLS Policies
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('reference-images', 'reference-images', false),
  ('completion-photos', 'completion-photos', false)
on conflict (id) do nothing;

-- Reference images: authenticated users can read; admin can manage
create policy "storage_ref_images_read"
  on storage.objects for select
  using (bucket_id = 'reference-images' and auth.uid() is not null);

create policy "storage_ref_images_admin_write"
  on storage.objects for all
  using (bucket_id = 'reference-images' and public.is_admin())
  with check (bucket_id = 'reference-images' and public.is_admin());

-- Completion photos: worker can read/upload strictly under <worker_id>/...; admin can manage all
create policy "storage_completion_photos_read"
  on storage.objects for select
  using (
    bucket_id = 'completion-photos'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = public.current_worker_id()::text
    )
  );

create policy "storage_completion_photos_worker_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'completion-photos'
    and (
      public.is_admin()
      or (storage.foldername(name))[1] = public.current_worker_id()::text
    )
  );

create policy "storage_completion_photos_admin_delete"
  on storage.objects for delete
  using (bucket_id = 'completion-photos' and public.is_admin());
