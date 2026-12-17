"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth/session";
import {
  cancelPendingAssignmentSchema,
  createAssignmentsBatchSchema,
  editPendingAssignmentSchema,
  moveQueueItemSchema,
  toggleWorkerQueuePauseSchema,
} from "@/lib/admin/assignments-schema";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getWhatsAppTemplateConfig } from "@/lib/whatsapp/client";
import { dispatchNotificationLogById } from "@/lib/whatsapp/retry";

export interface AssignmentActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function ensureAdminContext() {
  const session = await getSessionContext();
  if (!session.configured) {
    return {
      ok: false as const,
      error:
        "Supabase is not configured. Configure .env.local in Phase 11 before managing assignments.",
    };
  }
  if (
    !session.profile ||
    session.profile.role !== "admin" ||
    !session.profile.isActive
  ) {
    return {
      ok: false as const,
      error: "Unauthorized: Admin privileges required.",
    };
  }

  const adminClient = createAdminSupabaseClient();
  const serverClient = await createServerSupabaseClient();
  const db = adminClient ?? serverClient;
  if (!db) {
    return { ok: false as const, error: "Supabase client unavailable." };
  }

  return { ok: true as const, actorId: session.profile.id, db };
}

export async function createAssignmentsAction(
  workerId: string,
  entries: Array<{
    assignmentCode: string;
    designId: string;
    combinationId: string;
    weavingInstructions: string;
  }>
): Promise<AssignmentActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = createAssignmentsBatchSchema.safeParse({ workerId, entries });
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid assignment payload.",
    };
  }

  const { workerId: validWorkerId, entries: validEntries } = parsed.data;

  const [workerRes, activeRes, queueMaxRes, settingsRes] = await Promise.all([
    ctx.db
      .from("workers")
      .select("id, profile_id, worker_code, phone_e164, whatsapp_opt_in, is_active, is_queue_paused, profiles(full_name)")
      .eq("id", validWorkerId)
      .maybeSingle(),
    ctx.db
      .from("assignments")
      .select("id")
      .eq("worker_id", validWorkerId)
      .in("status", ["ASSIGNED", "ACCEPTED", "IN PROGRESS"])
      .limit(1)
      .maybeSingle(),
    ctx.db
      .from("worker_assignment_queues")
      .select("queue_sequence")
      .eq("worker_id", validWorkerId)
      .eq("queue_state", "QUEUED")
      .order("queue_sequence", { ascending: false })
      .limit(1)
      .maybeSingle(),
    ctx.db
      .from("admin_settings")
      .select("global_auto_assign_enabled, whatsapp_enabled")
      .limit(1)
      .maybeSingle(),
  ]);

  if (workerRes.error || !workerRes.data) {
    return { ok: false, error: "Selected worker not found." };
  }

  const worker = workerRes.data;
  const hasActiveAssignment = Boolean(activeRes.data);
  const globalAutoAssignEnabled = settingsRes.data
    ? Boolean(settingsRes.data.global_auto_assign_enabled)
    : true;
  const canAutoActivateFirst =
    !hasActiveAssignment &&
    Boolean(worker.is_active) &&
    !Boolean(worker.is_queue_paused) &&
    globalAutoAssignEnabled;

  let nextSequence = Number(queueMaxRes.data?.queue_sequence ?? 0) + 1;
  let activatedFirst = false;

  for (let i = 0; i < validEntries.length; i++) {
    const entry = validEntries[i];
    const shouldActivate = i === 0 && canAutoActivateFirst;
    const nowIso = new Date().toISOString();

    const { data: insertedAssignment, error: insertErr } = await ctx.db
      .from("assignments")
      .insert({
        assignment_code: entry.assignmentCode,
        worker_id: validWorkerId,
        design_id: entry.designId,
        combination_id: entry.combinationId,
        weaving_instructions_snapshot: entry.weavingInstructions,
        status: shouldActivate ? "ASSIGNED" : "QUEUED",
        assigned_at: shouldActivate ? nowIso : null,
        created_by: ctx.actorId,
      })
      .select("id")
      .single();

    if (insertErr || !insertedAssignment) {
      return {
        ok: false,
        error:
          insertErr?.message ??
          `Failed to insert assignment ${entry.assignmentCode}.`,
      };
    }

    const assignmentId = String(insertedAssignment.id);
    const seq = shouldActivate ? 1 : nextSequence++;

    const { error: queueErr } = await ctx.db
      .from("worker_assignment_queues")
      .insert({
        worker_id: validWorkerId,
        assignment_id: assignmentId,
        queue_sequence: seq,
        queue_state: shouldActivate ? "ACTIVE" : "QUEUED",
      });

    if (queueErr) {
      return {
        ok: false,
        error: `Queue insert failed for ${entry.assignmentCode}: ${queueErr.message}`,
      };
    }

    await ctx.db.from("production_logs").insert({
      assignment_id: assignmentId,
      worker_id: validWorkerId,
      from_status: null,
      to_status: shouldActivate ? "ASSIGNED" : "QUEUED",
      actor_id: ctx.actorId,
      notes: shouldActivate
        ? "First assignment activated automatically for idle worker."
        : `Queued at sequence #${seq}.`,
    });

    if (shouldActivate) {
      activatedFirst = true;
      await ctx.db.from("notifications").insert({
        recipient_profile_id: worker.profile_id,
        assignment_id: assignmentId,
        type: "NEW_ASSIGNMENT",
        title: `New Saree Assignment: ${entry.assignmentCode}`,
        message: `Your new saree assignment (${entry.assignmentCode}) is ready to weave.`,
      });

      const whatsappEnabled = settingsRes.data
        ? Boolean(settingsRes.data.whatsapp_enabled)
        : false;
      if (whatsappEnabled && worker.whatsapp_opt_in && worker.phone_e164) {
        try {
          const [{ data: designRow }, { data: combRow }] = await Promise.all([
            ctx.db
              .from("saree_designs")
              .select("saree_name")
              .eq("id", entry.designId)
              .maybeSingle(),
            ctx.db
              .from("colour_combinations")
              .select("body_colour_name, border_colour_name")
              .eq("id", entry.combinationId)
              .maybeSingle(),
          ]);

          const profRaw = worker.profiles;
          const profObj = Array.isArray(profRaw) ? profRaw[0] : profRaw;
          const workerName =
            profObj && typeof profObj === "object" && "full_name" in profObj
              ? String(profObj.full_name)
              : String(worker.worker_code);

          const templates = getWhatsAppTemplateConfig();
          const { data: logRow } = await ctx.db
            .from("notification_logs")
            .insert({
              worker_id: validWorkerId,
              assignment_id: assignmentId,
              channel: "whatsapp",
              template_name: templates.newAssignmentTemplate,
              recipient_phone: String(worker.phone_e164),
              delivery_status: "PENDING",
              attempt_count: 0,
              payload: {
                worker_name: workerName,
                assignment_code: entry.assignmentCode,
                design_name: String(designRow?.saree_name ?? "Saree Design"),
                body_colour: String(combRow?.body_colour_name ?? "Body"),
                border_colour: String(combRow?.border_colour_name ?? "Border"),
              },
            })
            .select("id")
            .single();

          if (logRow?.id) {
            await dispatchNotificationLogById(String(logRow.id));
          }
        } catch (waErr) {
          console.error("New assignment WhatsApp dispatch error:", waErr);
        }
      }
    }
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "ASSIGNMENTS_QUEUED",
    entity_type: "workers",
    entity_id: validWorkerId,
    metadata: {
      count: validEntries.length,
      activated_first: activatedFirst,
    },
  });

  revalidatePath("/admin/assignments");
  revalidatePath("/admin/queues");
  revalidatePath("/admin");
  revalidatePath("/worker");

  return {
    ok: true,
    message: activatedFirst
      ? `Added ${validEntries.length} assignment(s) to ${worker.worker_code}. First saree activated immediately.`
      : `Queued ${validEntries.length} assignment(s) for ${worker.worker_code}.`,
  };
}

export async function editPendingAssignmentAction(
  _prev: AssignmentActionResult,
  formData: FormData
): Promise<AssignmentActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = editPendingAssignmentSchema.safeParse({
    assignmentId: formData.get("assignmentId"),
    designId: formData.get("designId"),
    combinationId: formData.get("combinationId"),
    weavingInstructions: formData.get("weavingInstructions"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid edit payload.",
    };
  }

  const { assignmentId, designId, combinationId, weavingInstructions } =
    parsed.data;

  const { data: existing } = await ctx.db
    .from("assignments")
    .select("id, status, assignment_code")
    .eq("id", assignmentId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Assignment not found." };
  }

  if (existing.status !== "QUEUED") {
    return {
      ok: false,
      error: "Only pending (QUEUED) assignments can be edited.",
    };
  }

  const { error: updateErr } = await ctx.db
    .from("assignments")
    .update({
      design_id: designId,
      combination_id: combinationId,
      weaving_instructions_snapshot: weavingInstructions,
    })
    .eq("id", assignmentId);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "PENDING_ASSIGNMENT_EDITED",
    entity_type: "assignments",
    entity_id: assignmentId,
    metadata: { assignment_code: existing.assignment_code },
  });

  revalidatePath("/admin/assignments");
  revalidatePath("/admin/queues");

  return { ok: true, message: "Pending assignment updated." };
}

export async function cancelPendingAssignmentAction(
  assignmentId: string,
  workerId: string
): Promise<AssignmentActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = cancelPendingAssignmentSchema.safeParse({
    assignmentId,
    workerId,
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid cancellation payload." };
  }

  const { data: existing } = await ctx.db
    .from("assignments")
    .select("id, status, assignment_code")
    .eq("id", assignmentId)
    .eq("worker_id", workerId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Assignment not found." };
  }

  if (existing.status !== "QUEUED") {
    return {
      ok: false,
      error: "Only pending (QUEUED) assignments can be cancelled here.",
    };
  }

  const { error: cancelErr } = await ctx.db
    .from("assignments")
    .update({ status: "CANCELLED" })
    .eq("id", assignmentId);

  if (cancelErr) {
    return { ok: false, error: cancelErr.message };
  }

  await ctx.db
    .from("worker_assignment_queues")
    .update({ queue_state: "CANCELLED" })
    .eq("assignment_id", assignmentId);

  // Compact remaining QUEUED sequence numbers cleanly
  const { data: remaining } = await ctx.db
    .from("worker_assignment_queues")
    .select("id")
    .eq("worker_id", workerId)
    .eq("queue_state", "QUEUED")
    .order("queue_sequence", { ascending: true });

  if (remaining && remaining.length > 0) {
    for (let i = 0; i < remaining.length; i++) {
      await ctx.db
        .from("worker_assignment_queues")
        .update({ queue_sequence: 10000 + i + 1 })
        .eq("id", remaining[i].id);
    }
    for (let i = 0; i < remaining.length; i++) {
      await ctx.db
        .from("worker_assignment_queues")
        .update({ queue_sequence: i + 1 })
        .eq("id", remaining[i].id);
    }
  }

  await ctx.db.from("production_logs").insert({
    assignment_id: assignmentId,
    worker_id: workerId,
    from_status: "QUEUED",
    to_status: "CANCELLED",
    actor_id: ctx.actorId,
    notes: "Cancelled by Admin before activation.",
  });

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "PENDING_ASSIGNMENT_CANCELLED",
    entity_type: "assignments",
    entity_id: assignmentId,
    metadata: { assignment_code: existing.assignment_code },
  });

  revalidatePath("/admin/assignments");
  revalidatePath("/admin/queues");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Cancelled queued assignment ${existing.assignment_code}.`,
  };
}

export async function moveQueueItemAction(
  workerId: string,
  assignmentId: string,
  direction: "up" | "down"
): Promise<AssignmentActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = moveQueueItemSchema.safeParse({
    workerId,
    assignmentId,
    direction,
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid reorder payload." };
  }

  const { data: queuedRows, error } = await ctx.db
    .from("worker_assignment_queues")
    .select("id, assignment_id, queue_sequence")
    .eq("worker_id", workerId)
    .eq("queue_state", "QUEUED")
    .order("queue_sequence", { ascending: true });

  if (error || !queuedRows || queuedRows.length < 2) {
    return { ok: false, error: "Need at least 2 queued items to reorder." };
  }

  const idx = queuedRows.findIndex((r) => r.assignment_id === assignmentId);
  if (idx === -1) {
    return { ok: false, error: "Queued assignment not found." };
  }

  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= queuedRows.length) {
    return { ok: false, error: "Cannot move further in that direction." };
  }

  const current = queuedRows[idx];
  const neighbor = queuedRows[swapIdx];
  const seqA = Number(current.queue_sequence);
  const seqB = Number(neighbor.queue_sequence);

  // Use temporary offset to avoid partial unique index collision on (worker_id, queue_sequence)
  await ctx.db
    .from("worker_assignment_queues")
    .update({ queue_sequence: 999999 })
    .eq("id", current.id);
  await ctx.db
    .from("worker_assignment_queues")
    .update({ queue_sequence: seqA })
    .eq("id", neighbor.id);
  await ctx.db
    .from("worker_assignment_queues")
    .update({ queue_sequence: seqB })
    .eq("id", current.id);

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "WORKER_QUEUE_REORDERED",
    entity_type: "workers",
    entity_id: workerId,
    metadata: { assignment_id: assignmentId, direction },
  });

  revalidatePath("/admin/queues");
  revalidatePath("/admin/assignments");
  revalidatePath("/worker/next");

  return { ok: true, message: "Queue order updated." };
}

export async function toggleWorkerQueuePauseAction(
  workerId: string,
  isQueuePaused: boolean
): Promise<AssignmentActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = toggleWorkerQueuePauseSchema.safeParse({
    workerId,
    isQueuePaused,
  });
  if (!parsed.success) {
    return { ok: false, error: "Invalid queue pause request." };
  }

  const { error } = await ctx.db
    .from("workers")
    .update({ is_queue_paused: isQueuePaused })
    .eq("id", workerId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: isQueuePaused ? "WORKER_QUEUE_PAUSED" : "WORKER_QUEUE_RESUMED",
    entity_type: "workers",
    entity_id: workerId,
    metadata: { is_queue_paused: isQueuePaused },
  });

  revalidatePath("/admin/queues");
  revalidatePath("/admin/assignments");
  revalidatePath("/admin");
  revalidatePath("/worker");

  return {
    ok: true,
    message: isQueuePaused
      ? "Worker assignment queue paused."
      : "Worker assignment queue resumed.",
  };
}
