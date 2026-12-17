import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export interface AutoAssignWorkerState {
  workerId: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  isActive: boolean;
  isQueuePaused: boolean;
  activeAssignmentCode: string | null;
  activeStatus: string | null;
  nextQueuedCode: string | null;
  queuedCount: number;
}

export interface EngineAuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AutoAssignmentControlData {
  configured: boolean;
  globalAutoAssignEnabled: boolean;
  requirePhotoBeforeDone: boolean;
  workers: AutoAssignWorkerState[];
  recentAuditLogs: EngineAuditEntry[];
}

export async function getAutoAssignmentControlData(): Promise<AutoAssignmentControlData> {
  const configured = isSupabaseServerConfigured();
  if (!configured) {
    return {
      configured: false,
      globalAutoAssignEnabled: true,
      requirePhotoBeforeDone: true,
      workers: [],
      recentAuditLogs: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      globalAutoAssignEnabled: true,
      requirePhotoBeforeDone: true,
      workers: [],
      recentAuditLogs: [],
    };
  }

  const [settingsRes, workersRes, assignmentsRes, queuesRes, auditRes] =
    await Promise.all([
      supabase
        .from("admin_settings")
        .select("global_auto_assign_enabled, require_photo_before_done")
        .limit(1)
        .maybeSingle(),
      supabase
        .from("workers")
        .select("id, worker_code, loom_number, is_active, is_queue_paused, profiles(full_name)")
        .order("worker_code", { ascending: true }),
      supabase
        .from("assignments")
        .select("id, assignment_code, worker_id, status"),
      supabase
        .from("worker_assignment_queues")
        .select("worker_id, assignment_id, queue_sequence, queue_state")
        .eq("queue_state", "QUEUED")
        .order("queue_sequence", { ascending: true }),
      supabase
        .from("audit_logs")
        .select("id, action, entity_type, entity_id, metadata, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const assignments = assignmentsRes.data ?? [];
  const assignmentById = new Map(assignments.map((a) => [String(a.id), a]));
  const activeStatuses = new Set(["ASSIGNED", "ACCEPTED", "IN PROGRESS"]);

  const workers: AutoAssignWorkerState[] = (workersRes.data ?? []).map((w) => {
    const wid = String(w.id);
    const profRaw = Array.isArray(w.profiles) ? w.profiles[0] : w.profiles;
    const workerName =
      profRaw && typeof profRaw === "object" && "full_name" in profRaw
        ? String(profRaw.full_name)
        : String(w.worker_code);

    const active = assignments.find(
      (a) => a.worker_id === wid && activeStatuses.has(String(a.status))
    );
    const queuedForWorker = (queuesRes.data ?? []).filter(
      (q) => q.worker_id === wid
    );
    const firstQueue = queuedForWorker[0];
    const nextAssignment = firstQueue
      ? assignmentById.get(String(firstQueue.assignment_id))
      : undefined;

    return {
      workerId: wid,
      workerCode: String(w.worker_code),
      workerName,
      loomNumber: String(w.loom_number),
      isActive: Boolean(w.is_active),
      isQueuePaused: Boolean(w.is_queue_paused),
      activeAssignmentCode: active ? String(active.assignment_code) : null,
      activeStatus: active ? String(active.status) : null,
      nextQueuedCode: nextAssignment
        ? String(nextAssignment.assignment_code)
        : null,
      queuedCount: queuedForWorker.length,
    };
  });

  const recentAuditLogs: EngineAuditEntry[] = (auditRes.data ?? []).map(
    (log) => ({
      id: String(log.id),
      action: String(log.action),
      entityType: String(log.entity_type),
      entityId: log.entity_id ? String(log.entity_id) : null,
      metadata:
        log.metadata && typeof log.metadata === "object"
          ? (log.metadata as Record<string, unknown>)
          : {},
      createdAt: String(log.created_at),
    })
  );

  return {
    configured: true,
    globalAutoAssignEnabled: settingsRes.data
      ? Boolean(settingsRes.data.global_auto_assign_enabled)
      : true,
    requirePhotoBeforeDone: settingsRes.data
      ? Boolean(settingsRes.data.require_photo_before_done)
      : true,
    workers,
    recentAuditLogs,
  };
}
