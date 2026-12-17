-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0002: Assignments, Queues, Logs & History
-- ============================================================================

-- 6. assignments
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  assignment_code text not null unique,
  worker_id uuid not null references public.workers(id) on delete restrict,
  design_id uuid not null references public.saree_designs(id) on delete restrict,
  combination_id uuid not null references public.colour_combinations(id) on delete restrict,
  weaving_instructions_snapshot text not null,
  status public.assignment_status not null default 'QUEUED',
  assigned_at timestamptz,
  accepted_at timestamptz,
  started_at timestamptz,
  submitted_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  production_duration_seconds integer,
  submission_idempotency_key text unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_assignments_updated_at
  before update on public.assignments
  for each row execute function public.set_updated_at();

-- CRITICAL SAFETY CONSTRAINT: Never activate two assignments simultaneously for one worker
create unique index if not exists idx_assignments_one_active_per_worker
  on public.assignments(worker_id)
  where status in ('ASSIGNED', 'ACCEPTED', 'IN PROGRESS');

create index if not exists idx_assignments_worker_status
  on public.assignments(worker_id, status);

create index if not exists idx_assignments_submitted_at
  on public.assignments(submitted_at desc);

-- 7. worker_assignment_queues
create table if not exists public.worker_assignment_queues (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.workers(id) on delete restrict,
  assignment_id uuid not null unique references public.assignments(id) on delete cascade,
  queue_sequence integer not null check (queue_sequence > 0),
  queue_state public.queue_state not null default 'QUEUED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_worker_queues_updated_at
  before update on public.worker_assignment_queues
  for each row execute function public.set_updated_at();

create unique index if not exists idx_worker_queue_active_seq
  on public.worker_assignment_queues(worker_id, queue_sequence)
  where queue_state = 'QUEUED';

create index if not exists idx_worker_queue_lookup
  on public.worker_assignment_queues(worker_id, queue_state, queue_sequence);

-- 8. production_logs
create table if not exists public.production_logs (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete restrict,
  from_status public.assignment_status,
  to_status public.assignment_status not null,
  actor_id uuid references public.profiles(id) on delete set null,
  notes text,
  logged_at timestamptz not null default now()
);

create index if not exists idx_production_logs_assignment on public.production_logs(assignment_id, logged_at desc);
create index if not exists idx_production_logs_worker on public.production_logs(worker_id, logged_at desc);

-- 9. completion_photos
create table if not exists public.completion_photos (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete restrict,
  storage_bucket text not null default 'completion-photos',
  storage_path text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  uploaded_by uuid references public.profiles(id) on delete set null,
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_completion_photos_assignment on public.completion_photos(assignment_id);
create index if not exists idx_completion_photos_worker on public.completion_photos(worker_id, uploaded_at desc);

-- 10. notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  assignment_id uuid references public.assignments(id) on delete set null,
  type public.notification_type not null,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications(recipient_profile_id, is_read, created_at desc);

-- 11. notification_logs
create table if not exists public.notification_logs (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications(id) on delete set null,
  worker_id uuid references public.workers(id) on delete set null,
  assignment_id uuid references public.assignments(id) on delete set null,
  channel text not null default 'whatsapp',
  template_name text not null,
  recipient_phone text not null,
  provider_message_id text,
  delivery_status public.delivery_status not null default 'PENDING',
  attempt_count integer not null default 0,
  next_retry_at timestamptz,
  error_message text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_notification_logs_updated_at
  before update on public.notification_logs
  for each row execute function public.set_updated_at();

create index if not exists idx_notification_logs_status on public.notification_logs(delivery_status, next_retry_at);
create index if not exists idx_notification_logs_provider_msg on public.notification_logs(provider_message_id);

-- 12. production_history (Immutable permanent archive)
create table if not exists public.production_history (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references public.assignments(id) on delete restrict,
  worker_id uuid not null references public.workers(id) on delete restrict,
  worker_name_snapshot text not null,
  loom_number_snapshot text not null,
  design_name_snapshot text not null,
  combination_summary_snapshot text not null,
  started_at timestamptz,
  completed_at timestamptz not null,
  duration_seconds integer,
  verification_status public.assignment_status not null default 'COMPLETION SUBMITTED',
  completion_photo_path text,
  created_at timestamptz not null default now()
);

create index if not exists idx_production_history_worker on public.production_history(worker_id, completed_at desc);

-- 13. admin_settings (Singleton configuration row)
create table if not exists public.admin_settings (
  id uuid primary key default gen_random_uuid(),
  global_auto_assign_enabled boolean not null default true,
  whatsapp_enabled boolean not null default false,
  max_whatsapp_retries integer not null default 3 check (max_whatsapp_retries between 0 and 10),
  require_photo_before_done boolean not null default true,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger trg_admin_settings_updated_at
  before update on public.admin_settings
  for each row execute function public.set_updated_at();

-- 14. audit_logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip_address text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs(created_at desc);
create index if not exists idx_audit_logs_entity on public.audit_logs(entity_type, entity_id);
