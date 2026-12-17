import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AssignmentStatus } from "@/types/domain";

export interface AdminWorkerRecord {
  id: string;
  profileId: string;
  workerCode: string;
  fullName: string;
  username: string;
  phoneE164: string | null;
  whatsappOptIn: boolean;
  loomNumber: string;
  isActive: boolean;
  isQueuePaused: boolean;
  currentAssignmentCode: string | null;
  currentAssignmentStatus: AssignmentStatus | "WAITING FOR NEXT SAREE";
  completedCount: number;
  pendingCount: number;
  lastActivityAt: string | null;
}

export interface AdminWorkerHistoryRecord {
  id: string;
  assignmentId: string;
  assignmentCode: string;
  designName: string;
  combinationSummary: string;
  startedAt: string | null;
  completedAt: string;
  durationSeconds: number | null;
  verificationStatus: AssignmentStatus;
  completionPhotoPath: string | null;
}

export interface AdminWorkerDirectoryData {
  configured: boolean;
  serviceRoleConfigured: boolean;
  workers: AdminWorkerRecord[];
}

export interface AdminWorkerDetailData {
  configured: boolean;
  serviceRoleConfigured: boolean;
  worker: AdminWorkerRecord | null;
  history: AdminWorkerHistoryRecord[];
}

export async function getAdminWorkersDirectory(): Promise<AdminWorkerDirectoryData> {
  const configured = isSupabaseServerConfigured();
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!configured) {
    return {
      configured: false,
      serviceRoleConfigured,
      workers: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      serviceRoleConfigured,
      workers: [],
    };
  }

  const [workersRes, assignmentsRes] = await Promise.all([
    supabase
      .from("workers")
      .select(
        "id, profile_id, worker_code, loom_number, phone_e164, whatsapp_opt_in, is_active, is_queue_paused, last_activity_at, profiles(full_name, username)"
      )
      .order("worker_code", { ascending: true }),
    supabase
      .from("assignments")
      .select("id, assignment_code, worker_id, status"),
  ]);

  if (workersRes.error) {
    return {
      configured: true,
      serviceRoleConfigured,
      workers: [],
    };
  }

  const assignmentRows = assignmentsRes.data ?? [];
  const activeSet = new Set(["ASSIGNED", "ACCEPTED", "IN PROGRESS"]);
  const completedSet = new Set(["COMPLETION SUBMITTED", "VERIFIED"]);

  const workers: AdminWorkerRecord[] = (workersRes.data ?? []).map((row) => {
    const profileRaw = Array.isArray(row.profiles)
      ? row.profiles[0]
      : row.profiles;
    const profileObj =
      profileRaw && typeof profileRaw === "object"
        ? (profileRaw as Record<string, unknown>)
        : {};

    const workerAssignments = assignmentRows.filter(
      (a) => a.worker_id === row.id
    );
    const active = workerAssignments.find((a) =>
      activeSet.has(String(a.status))
    );

    return {
      id: String(row.id),
      profileId: String(row.profile_id),
      workerCode: String(row.worker_code),
      fullName: String(profileObj.full_name ?? row.worker_code),
      username: String(profileObj.username ?? ""),
      phoneE164: row.phone_e164 ? String(row.phone_e164) : null,
      whatsappOptIn: Boolean(row.whatsapp_opt_in),
      loomNumber: String(row.loom_number),
      isActive: Boolean(row.is_active),
      isQueuePaused: Boolean(row.is_queue_paused),
      currentAssignmentCode: active ? String(active.assignment_code) : null,
      currentAssignmentStatus: active
        ? (String(active.status) as AssignmentStatus)
        : "WAITING FOR NEXT SAREE",
      completedCount: workerAssignments.filter((a) =>
        completedSet.has(String(a.status))
      ).length,
      pendingCount: workerAssignments.filter((a) => a.status === "QUEUED")
        .length,
      lastActivityAt: row.last_activity_at ? String(row.last_activity_at) : null,
    };
  });

  return {
    configured: true,
    serviceRoleConfigured,
    workers,
  };
}

export async function getAdminWorkerDetail(
  workerId: string
): Promise<AdminWorkerDetailData> {
  const configured = isSupabaseServerConfigured();
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!configured) {
    return {
      configured: false,
      serviceRoleConfigured,
      worker: null,
      history: [],
    };
  }

  const directory = await getAdminWorkersDirectory();
  const worker = directory.workers.find((w) => w.id === workerId) ?? null;

  if (!worker) {
    return {
      configured: true,
      serviceRoleConfigured,
      worker: null,
      history: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: true,
      serviceRoleConfigured,
      worker,
      history: [],
    };
  }

  const { data: historyRows } = await supabase
    .from("production_history")
    .select(
      "id, assignment_id, design_name_snapshot, combination_summary_snapshot, started_at, completed_at, duration_seconds, verification_status, completion_photo_path, assignments(assignment_code)"
    )
    .eq("worker_id", workerId)
    .order("completed_at", { ascending: false })
    .limit(100);

  const history: AdminWorkerHistoryRecord[] = (historyRows ?? []).map((h) => {
    const aRaw = Array.isArray(h.assignments)
      ? h.assignments[0]
      : h.assignments;
    const assignmentCode =
      aRaw && typeof aRaw === "object" && "assignment_code" in aRaw
        ? String(aRaw.assignment_code)
        : String(h.assignment_id);

    return {
      id: String(h.id),
      assignmentId: String(h.assignment_id),
      assignmentCode,
      designName: String(h.design_name_snapshot),
      combinationSummary: String(h.combination_summary_snapshot),
      startedAt: h.started_at ? String(h.started_at) : null,
      completedAt: String(h.completed_at),
      durationSeconds:
        typeof h.duration_seconds === "number" ? h.duration_seconds : null,
      verificationStatus: String(h.verification_status) as AssignmentStatus,
      completionPhotoPath: h.completion_photo_path
        ? String(h.completion_photo_path)
        : null,
    };
  });

  return {
    configured: true,
    serviceRoleConfigured,
    worker,
    history,
  };
}
