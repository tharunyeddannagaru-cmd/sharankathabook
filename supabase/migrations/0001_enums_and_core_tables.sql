-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0001: Enums and Core Tables
-- ============================================================================

create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type public.user_role as enum ('admin', 'worker');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.assignment_status as enum (
    'QUEUED',
    'ASSIGNED',
    'ACCEPTED',
    'IN PROGRESS',
    'COMPLETION SUBMITTED',
    'VERIFIED',
    'REJECTED',
    'CANCELLED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.queue_state as enum (
    'QUEUED',
    'ACTIVE',
    'COMPLETED',
    'CANCELLED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_type as enum (
    'NEW_ASSIGNMENT',
    'NEXT_ASSIGNMENT',
    'QUEUE_EMPTY',
    'COMPLETION_SUBMITTED',
    'SUBMISSION_REJECTED'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.delivery_status as enum (
    'PENDING',
    'SENT',
    'DELIVERED',
    'READ',
    'FAILED'
  );
exception when duplicate_object then null; end $$;

-- Timestamp maintenance helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'worker',
  full_name text not null,
  username text not null unique,
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. workers (11 individual power loom workers)
create table if not exists public.workers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null unique references public.profiles(id) on delete restrict,
  worker_code text not null unique,
  loom_number text not null unique,
  phone_e164 text,
  whatsapp_opt_in boolean not null default false,
  whatsapp_opt_in_at timestamptz,
  is_active boolean not null default true,
  is_queue_paused boolean not null default false,
  last_activity_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_workers_updated_at
  before update on public.workers
  for each row execute function public.set_updated_at();

-- 3. colour_combinations
create table if not exists public.colour_combinations (
  id uuid primary key default gen_random_uuid(),
  combination_code text not null unique,
  name text not null,
  body_colour_name text not null,
  body_colour_hex text not null check (body_colour_hex ~ '^#[0-9A-Fa-f]{6}$'),
  border_colour_name text not null,
  border_colour_hex text not null check (border_colour_hex ~ '^#[0-9A-Fa-f]{6}$'),
  pallu_colour_name text not null,
  pallu_colour_hex text not null check (pallu_colour_hex ~ '^#[0-9A-Fa-f]{6}$'),
  additional_threads jsonb not null default '[]'::jsonb,
  weaving_instructions text not null,
  production_notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_colour_combinations_updated_at
  before update on public.colour_combinations
  for each row execute function public.set_updated_at();

-- 4. saree_designs
create table if not exists public.saree_designs (
  id uuid primary key default gen_random_uuid(),
  design_code text not null unique,
  saree_name text not null,
  default_combination_id uuid references public.colour_combinations(id) on delete set null,
  border_design text,
  pallu_design text,
  thread_details text,
  weaving_instructions text not null,
  production_notes text,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_saree_designs_updated_at
  before update on public.saree_designs
  for each row execute function public.set_updated_at();

-- 5. saree_reference_images
create table if not exists public.saree_reference_images (
  id uuid primary key default gen_random_uuid(),
  combination_id uuid references public.colour_combinations(id) on delete cascade,
  design_id uuid references public.saree_designs(id) on delete cascade,
  storage_path text not null,
  caption text,
  sort_order integer not null default 1,
  created_at timestamptz not null default now(),
  constraint chk_reference_parent check (combination_id is not null or design_id is not null)
);

create index if not exists idx_ref_images_combination on public.saree_reference_images(combination_id);
create index if not exists idx_ref_images_design on public.saree_reference_images(design_id);
