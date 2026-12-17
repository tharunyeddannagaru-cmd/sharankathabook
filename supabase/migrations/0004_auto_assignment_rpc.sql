-- ============================================================================
-- SHARAN KATHA BOOK - Migration 0004: Atomic Assignment Engine RPCs
-- ============================================================================

-- 1. Atomic START WEAVING RPC
create or replace function public.start_weaving_assignment(
  p_assignment_id uuid,
  p_worker_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_assignment public.assignments%rowtype;
  v_now timestamptz := now();
begin
  select *
  into v_assignment
  from public.assignments
  where id = p_assignment_id
    and worker_id = p_worker_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Assignment not found for this worker.');
  end if;

  if v_assignment.status = 'IN PROGRESS' then
    return jsonb_build_object(
      'ok', true,
      'assignment_id', v_assignment.id,
      'status', v_assignment.status,
      'started_at', v_assignment.started_at
    );
  end if;

  if v_assignment.status not in ('ASSIGNED', 'ACCEPTED') then
    return jsonb_build_object(
      'ok', false,
      'error', format('Cannot start weaving from status %s.', v_assignment.status)
    );
  end if;

  update public.assignments
  set status = 'IN PROGRESS',
      accepted_at = coalesce(accepted_at, v_now),
      started_at = coalesce(started_at, v_now)
  where id = v_assignment.id;

  update public.workers
  set last_activity_at = v_now
  where id = p_worker_id;

  insert into public.production_logs (
    assignment_id, worker_id, from_status, to_status, actor_id, notes
  ) values (
    v_assignment.id, p_worker_id, v_assignment.status, 'IN PROGRESS', p_actor_id, 'Worker started weaving.'
  );

  insert into public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) values (
    p_actor_id, 'worker', 'WEAVING_STARTED', 'assignments', v_assignment.id::text,
    jsonb_build_object('assignment_code', v_assignment.assignment_code, 'worker_id', p_worker_id)
  );

  return jsonb_build_object(
    'ok', true,
    'assignment_id', v_assignment.id,
    'status', 'IN PROGRESS',
    'started_at', v_now
  );
end;
$$;

-- 2. Atomic COMPLETION + AUTOMATIC NEXT-SAREE ASSIGNMENT RPC
create or replace function public.complete_and_advance_assignment(
  p_assignment_id uuid,
  p_worker_id uuid,
  p_photo_id uuid,
  p_idempotency_key text,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing_idempotent public.assignments%rowtype;
  v_worker public.workers%rowtype;
  v_worker_profile public.profiles%rowtype;
  v_assignment public.assignments%rowtype;
  v_photo public.completion_photos%rowtype;
  v_design public.saree_designs%rowtype;
  v_comb public.colour_combinations%rowtype;
  v_settings public.admin_settings%rowtype;
  v_next_queue public.worker_assignment_queues%rowtype;
  v_next_assignment public.assignments%rowtype;
  v_active_next public.assignments%rowtype;
  v_now timestamptz := now();
  v_duration integer;
  v_global_auto boolean := true;
  v_require_photo boolean := true;
  v_next_id uuid := null;
  v_next_code text := null;
  v_queue_empty boolean := false;
  v_queue_paused boolean := false;
begin
  -- Idempotency guard first
  select *
  into v_existing_idempotent
  from public.assignments
  where submission_idempotency_key = p_idempotency_key
    and worker_id = p_worker_id;

  if found then
    select *
    into v_active_next
    from public.assignments
    where worker_id = p_worker_id
      and status in ('ASSIGNED', 'ACCEPTED', 'IN PROGRESS')
    limit 1;

    return jsonb_build_object(
      'ok', true,
      'already_processed', true,
      'completed_assignment_id', v_existing_idempotent.id,
      'completed_assignment_code', v_existing_idempotent.assignment_code,
      'next_assignment_id', v_active_next.id,
      'next_assignment_code', v_active_next.assignment_code
    );
  end if;

  -- Lock worker row to serialize queue transitions for this worker
  select *
  into v_worker
  from public.workers
  where id = p_worker_id
  for update;

  if not found or not v_worker.is_active then
    return jsonb_build_object('ok', false, 'error', 'Active worker not found.');
  end if;

  select * into v_worker_profile from public.profiles where id = v_worker.profile_id;

  -- Lock current assignment
  select *
  into v_assignment
  from public.assignments
  where id = p_assignment_id
    and worker_id = p_worker_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Assignment not found for this worker.');
  end if;

  if v_assignment.status <> 'IN PROGRESS' then
    return jsonb_build_object(
      'ok', false,
      'error', format('Assignment must be IN PROGRESS before submitting completion (current: %s).', v_assignment.status)
    );
  end if;

  -- Load admin settings
  select * into v_settings from public.admin_settings limit 1;
  if found then
    v_global_auto := v_settings.global_auto_assign_enabled;
    v_require_photo := v_settings.require_photo_before_done;
  end if;

  -- Verify mandatory completion photograph
  select *
  into v_photo
  from public.completion_photos
  where id = p_photo_id
    and assignment_id = p_assignment_id
    and worker_id = p_worker_id;

  if v_require_photo and not found then
    return jsonb_build_object('ok', false, 'error', 'Mandatory completion photograph not found.');
  end if;

  v_duration := greatest(
    0,
    extract(epoch from (v_now - coalesce(v_assignment.started_at, v_assignment.assigned_at, v_now)))::integer
  );

  -- Mark current assignment completed
  update public.assignments
  set status = 'COMPLETION SUBMITTED',
      submitted_at = v_now,
      production_duration_seconds = v_duration,
      submission_idempotency_key = p_idempotency_key
  where id = v_assignment.id;

  update public.worker_assignment_queues
  set queue_state = 'COMPLETED'
  where assignment_id = v_assignment.id;

  update public.workers
  set last_activity_at = v_now
  where id = p_worker_id;

  -- Snapshot permanent immutable production_history
  select * into v_design from public.saree_designs where id = v_assignment.design_id;
  select * into v_comb from public.colour_combinations where id = v_assignment.combination_id;

  insert into public.production_history (
    assignment_id,
    worker_id,
    worker_name_snapshot,
    loom_number_snapshot,
    design_name_snapshot,
    combination_summary_snapshot,
    started_at,
    completed_at,
    duration_seconds,
    verification_status,
    completion_photo_path
  ) values (
    v_assignment.id,
    p_worker_id,
    coalesce(v_worker_profile.full_name, v_worker.worker_code),
    v_worker.loom_number,
    coalesce(v_design.saree_name, 'Saree Design'),
    format('%s (%s / %s / %s)',
      coalesce(v_comb.name, 'Combination'),
      coalesce(v_comb.body_colour_name, ''),
      coalesce(v_comb.border_colour_name, ''),
      coalesce(v_comb.pallu_colour_name, '')
    ),
    v_assignment.started_at,
    v_now,
    v_duration,
    'COMPLETION SUBMITTED',
    v_photo.storage_path
  );

  insert into public.production_logs (
    assignment_id, worker_id, from_status, to_status, actor_id, notes
  ) values (
    v_assignment.id, p_worker_id, 'IN PROGRESS', 'COMPLETION SUBMITTED', p_actor_id,
    'Completion photo verified and submission recorded.'
  );

  -- Notify active admins of completion
  insert into public.notifications (recipient_profile_id, assignment_id, type, title, message)
  select p.id, v_assignment.id, 'COMPLETION_SUBMITTED',
    format('Completion Submitted: %s', v_assignment.assignment_code),
    format('%s (%s) completed %s.', coalesce(v_worker_profile.full_name, v_worker.worker_code), v_worker.loom_number, v_assignment.assignment_code)
  from public.profiles p
  where p.role = 'admin' and p.is_active = true;

  -- Auto-assignment step
  if not v_global_auto or v_worker.is_queue_paused then
    v_queue_paused := true;
  else
    select q.*
    into v_next_queue
    from public.worker_assignment_queues q
    join public.assignments a on a.id = q.assignment_id
    where q.worker_id = p_worker_id
      and q.queue_state = 'QUEUED'
      and a.status = 'QUEUED'
    order by q.queue_sequence asc
    limit 1
    for update skip locked;

    if found then
      update public.assignments
      set status = 'ASSIGNED',
          assigned_at = v_now
      where id = v_next_queue.assignment_id
      returning * into v_next_assignment;

      update public.worker_assignment_queues
      set queue_state = 'ACTIVE'
      where id = v_next_queue.id;

      v_next_id := v_next_assignment.id;
      v_next_code := v_next_assignment.assignment_code;

      insert into public.production_logs (
        assignment_id, worker_id, from_status, to_status, actor_id, notes
      ) values (
        v_next_id, p_worker_id, 'QUEUED', 'ASSIGNED', p_actor_id,
        format('Automatically activated after completion of %s.', v_assignment.assignment_code)
      );

      insert into public.notifications (recipient_profile_id, assignment_id, type, title, message)
      values (
        v_worker.profile_id,
        v_next_id,
        'NEXT_ASSIGNMENT',
        format('Next Saree Ready: %s', v_next_code),
        format('Your previous saree %s was submitted. Next saree %s is now active.', v_assignment.assignment_code, v_next_code)
      );
    else
      v_queue_empty := true;
      insert into public.notifications (recipient_profile_id, assignment_id, type, title, message)
      select p.id, null, 'QUEUE_EMPTY',
        format('Queue Empty: %s (%s)', v_worker.worker_code, v_worker.loom_number),
        format('%s has completed %s and is WAITING FOR NEXT SAREE.', coalesce(v_worker_profile.full_name, v_worker.worker_code), v_assignment.assignment_code)
      from public.profiles p
      where p.role = 'admin' and p.is_active = true;
    end if;
  end if;

  insert into public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, metadata
  ) values (
    p_actor_id, 'worker', 'COMPLETION_AND_AUTO_ADVANCE', 'assignments', v_assignment.id::text,
    jsonb_build_object(
      'completed_code', v_assignment.assignment_code,
      'next_assignment_id', v_next_id,
      'next_assignment_code', v_next_code,
      'queue_empty', v_queue_empty,
      'queue_paused', v_queue_paused
    )
  );

  return jsonb_build_object(
    'ok', true,
    'already_processed', false,
    'completed_assignment_id', v_assignment.id,
    'completed_assignment_code', v_assignment.assignment_code,
    'next_assignment_id', v_next_id,
    'next_assignment_code', v_next_code,
    'queue_empty', v_queue_empty,
    'queue_paused', v_queue_paused
  );
end;
$$;

-- 3. Safe Manual / Resume Next-Queued Promotion RPC
create or replace function public.promote_next_queued_assignment(
  p_worker_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_worker public.workers%rowtype;
  v_settings public.admin_settings%rowtype;
  v_active_exists boolean;
  v_next_queue public.worker_assignment_queues%rowtype;
  v_next_assignment public.assignments%rowtype;
  v_now timestamptz := now();
begin
  select * into v_worker from public.workers where id = p_worker_id for update;
  if not found or not v_worker.is_active then
    return jsonb_build_object('ok', false, 'error', 'Active worker not found.');
  end if;

  if v_worker.is_queue_paused then
    return jsonb_build_object('ok', false, 'error', 'Worker queue is paused.');
  end if;

  select * into v_settings from public.admin_settings limit 1;
  if found and not v_settings.global_auto_assign_enabled then
    return jsonb_build_object('ok', false, 'error', 'Global auto-assignment is paused.');
  end if;

  select exists (
    select 1 from public.assignments
    where worker_id = p_worker_id
      and status in ('ASSIGNED', 'ACCEPTED', 'IN PROGRESS')
  ) into v_active_exists;

  if v_active_exists then
    return jsonb_build_object('ok', false, 'error', 'Worker already has an active assignment.');
  end if;

  select q.*
  into v_next_queue
  from public.worker_assignment_queues q
  join public.assignments a on a.id = q.assignment_id
  where q.worker_id = p_worker_id
    and q.queue_state = 'QUEUED'
    and a.status = 'QUEUED'
  order by q.queue_sequence asc
  limit 1
  for update skip locked;

  if not found then
    return jsonb_build_object('ok', true, 'next_assignment_code', null);
  end if;

  update public.assignments
  set status = 'ASSIGNED',
      assigned_at = v_now
  where id = v_next_queue.assignment_id
  returning * into v_next_assignment;

  update public.worker_assignment_queues
  set queue_state = 'ACTIVE'
  where id = v_next_queue.id;

  insert into public.production_logs (
    assignment_id, worker_id, from_status, to_status, actor_id, notes
  ) values (
    v_next_assignment.id, p_worker_id, 'QUEUED', 'ASSIGNED', p_actor_id,
    'Next queued saree promoted.'
  );

  insert into public.notifications (recipient_profile_id, assignment_id, type, title, message)
  values (
    v_worker.profile_id,
    v_next_assignment.id,
    'NEW_ASSIGNMENT',
    format('New Saree Assignment: %s', v_next_assignment.assignment_code),
    format('Your saree assignment %s is now active.', v_next_assignment.assignment_code)
  );

  return jsonb_build_object(
    'ok', true,
    'next_assignment_id', v_next_assignment.id,
    'next_assignment_code', v_next_assignment.assignment_code
  );
end;
$$;
