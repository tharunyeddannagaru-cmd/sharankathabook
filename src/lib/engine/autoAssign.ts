import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getWhatsAppTemplateConfig } from "@/lib/whatsapp/client";
import { dispatchNotificationLogById } from "@/lib/whatsapp/retry";

export const startAssignmentSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
});

export const completeAssignmentSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
  photoId: z.string().uuid("Completion photo ID is required."),
  idempotencyKey: z
    .string()
    .trim()
    .min(8, "Valid idempotency key is required.")
    .max(128),
});

export interface CompleteAndAdvanceResult {
  ok: boolean;
  alreadyProcessed?: boolean;
  completedAssignmentId?: string;
  completedAssignmentCode?: string;
  nextAssignmentId?: string | null;
  nextAssignmentCode?: string | null;
  queueEmpty?: boolean;
  queuePaused?: boolean;
  error?: string;
}

export interface StartWeavingResult {
  ok: boolean;
  assignmentId?: string;
  status?: string;
  startedAt?: string;
  error?: string;
}

/**
 * Calls the atomic PostgreSQL RPC `start_weaving_assignment` using the
 * server-only service role client so workers cannot spoof timestamps or ownership.
 */
export async function executeStartWeaving(params: {
  assignmentId: string;
  workerId: string;
  actorId: string;
}): Promise<StartWeavingResult> {
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return {
      ok: false,
      error: "Server configuration missing SUPABASE_SERVICE_ROLE_KEY.",
    };
  }

  const { data, error } = await adminClient.rpc("start_weaving_assignment", {
    p_assignment_id: params.assignmentId,
    p_worker_id: params.workerId,
    p_actor_id: params.actorId,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const result = (data ?? {}) as Record<string, unknown>;
  if (!result.ok) {
    return {
      ok: false,
      error: String(result.error ?? "Unable to start weaving assignment."),
    };
  }

  return {
    ok: true,
    assignmentId: String(result.assignment_id ?? params.assignmentId),
    status: String(result.status ?? "IN PROGRESS"),
    startedAt: result.started_at ? String(result.started_at) : undefined,
  };
}

/**
 * Executes the atomic completion + automatic next-saree assignment transaction,
 * then queues post-commit notification logs without ever rolling back DB state
 * if WhatsApp delivery fails.
 */
export async function executeCompleteAndAutoAssign(params: {
  assignmentId: string;
  workerId: string;
  photoId: string;
  idempotencyKey: string;
  actorId: string;
}): Promise<CompleteAndAdvanceResult> {
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return {
      ok: false,
      error: "Server configuration missing SUPABASE_SERVICE_ROLE_KEY.",
    };
  }

  const { data, error } = await adminClient.rpc(
    "complete_and_advance_assignment",
    {
      p_assignment_id: params.assignmentId,
      p_worker_id: params.workerId,
      p_photo_id: params.photoId,
      p_idempotency_key: params.idempotencyKey,
      p_actor_id: params.actorId,
    }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  const result = (data ?? {}) as Record<string, unknown>;
  if (!result.ok) {
    return {
      ok: false,
      error: String(
        result.error ?? "Failed to complete assignment and advance queue."
      ),
    };
  }

  const alreadyProcessed = Boolean(result.already_processed);
  const completedAssignmentId = String(
    result.completed_assignment_id ?? params.assignmentId
  );
  const completedAssignmentCode = String(
    result.completed_assignment_code ?? ""
  );
  const nextAssignmentId = result.next_assignment_id
    ? String(result.next_assignment_id)
    : null;
  const nextAssignmentCode = result.next_assignment_code
    ? String(result.next_assignment_code)
    : null;
  const queueEmpty = Boolean(result.queue_empty);
  const queuePaused = Boolean(result.queue_paused);

  // Decoupled post-commit WhatsApp notification dispatch hook (Phase 12 wires Meta Cloud API).
  if (!alreadyProcessed) {
    try {
      await queuePostCommitNotificationLogs({
        adminClient,
        workerId: params.workerId,
        completedAssignmentId,
        completedAssignmentCode,
        nextAssignmentId,
        nextAssignmentCode,
      });
    } catch (notifErr) {
      // Never fail or duplicate assignment if notification queueing fails.
      console.error("Post-commit notification hook error:", notifErr);
    }
  }

  return {
    ok: true,
    alreadyProcessed,
    completedAssignmentId,
    completedAssignmentCode,
    nextAssignmentId,
    nextAssignmentCode,
    queueEmpty,
    queuePaused,
  };
}

async function queuePostCommitNotificationLogs(params: {
  adminClient: NonNullable<ReturnType<typeof createAdminSupabaseClient>>;
  workerId: string;
  completedAssignmentId: string;
  completedAssignmentCode: string;
  nextAssignmentId: string | null;
  nextAssignmentCode: string | null;
}) {
  const [{ data: worker }, { data: settings }] = await Promise.all([
    params.adminClient
      .from("workers")
      .select("id, worker_code, phone_e164, whatsapp_opt_in, profiles(full_name)")
      .eq("id", params.workerId)
      .maybeSingle(),
    params.adminClient
      .from("admin_settings")
      .select("whatsapp_enabled")
      .limit(1)
      .maybeSingle(),
  ]);

  const whatsappEnabled = settings ? Boolean(settings.whatsapp_enabled) : false;
  if (!whatsappEnabled) return;

  const profRaw = worker?.profiles;
  const profObj = Array.isArray(profRaw) ? profRaw[0] : profRaw;
  const workerName =
    profObj && typeof profObj === "object" && "full_name" in profObj
      ? String(profObj.full_name)
      : String(worker?.worker_code ?? "Worker");

  const templates = getWhatsAppTemplateConfig();

  // Log & dispatch admin completion update notification
  const adminAlertPhone = process.env.WHATSAPP_ADMIN_ALERT_PHONE;
  if (adminAlertPhone) {
    const { data: adminLog } = await params.adminClient
      .from("notification_logs")
      .insert({
        worker_id: params.workerId,
        assignment_id: params.completedAssignmentId,
        channel: "whatsapp",
        template_name: templates.adminCompletionTemplate,
        recipient_phone: adminAlertPhone,
        delivery_status: "PENDING",
        attempt_count: 0,
        payload: {
          worker_name: workerName,
          assignment_code: params.completedAssignmentCode,
          completed_at: new Date().toLocaleString("en-IN"),
        },
      })
      .select("id")
      .single();

    if (adminLog?.id) {
      await dispatchNotificationLogById(String(adminLog.id));
    }
  }

  // Log & dispatch worker next-assignment notification if opted in and next saree activated
  if (
    params.nextAssignmentId &&
    worker?.whatsapp_opt_in &&
    worker.phone_e164
  ) {
    const { data: nextDetails } = await params.adminClient
      .from("assignments")
      .select("saree_designs(saree_name)")
      .eq("id", params.nextAssignmentId)
      .maybeSingle();

    const designRaw = nextDetails?.saree_designs;
    const designObj = Array.isArray(designRaw) ? designRaw[0] : designRaw;
    const designName =
      designObj && typeof designObj === "object" && "saree_name" in designObj
        ? String(designObj.saree_name)
        : "Next Saree";

    const { data: workerLog } = await params.adminClient
      .from("notification_logs")
      .insert({
        worker_id: params.workerId,
        assignment_id: params.nextAssignmentId,
        channel: "whatsapp",
        template_name: templates.nextAssignmentTemplate,
        recipient_phone: String(worker.phone_e164),
        delivery_status: "PENDING",
        attempt_count: 0,
        payload: {
          worker_name: workerName,
          assignment_code: params.nextAssignmentCode,
          design_name: designName,
        },
      })
      .select("id")
      .single();

    if (workerLog?.id) {
      await dispatchNotificationLogById(String(workerLog.id));
    }
  }
}
