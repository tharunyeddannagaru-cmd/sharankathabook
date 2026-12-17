import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AssignmentStatus, QueueState } from "@/types/domain";

export interface QueueWorkerOption {
  id: string;
  workerCode: string;
  fullName: string;
  loomNumber: string;
  isActive: boolean;
  isQueuePaused: boolean;
}

export interface QueueDesignOption {
  id: string;
  designCode: string;
  sareeName: string;
  defaultCombinationId: string | null;
  weavingInstructions: string;
  isActive: boolean;
}

export interface QueueCombinationOption {
  id: string;
  combinationCode: string;
  name: string;
  bodyColourName: string;
  bodyColourHex: string;
  borderColourName: string;
  borderColourHex: string;
  palluColourName: string;
  palluColourHex: string;
  weavingInstructions: string;
}

export interface AssignmentQueueItem {
  id: string;
  assignmentCode: string;
  workerId: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  designId: string;
  designCode: string;
  designName: string;
  combinationId: string;
  combinationCode: string;
  combinationName: string;
  bodyColourName: string;
  bodyColourHex: string;
  borderColourName: string;
  borderColourHex: string;
  palluColourName: string;
  palluColourHex: string;
  weavingInstructions: string;
  status: AssignmentStatus;
  queueSequence: number | null;
  queueState: QueueState | null;
  createdAt: string;
  assignedAt: string | null;
  startedAt: string | null;
  submittedAt: string | null;
}

export interface WorkerQueueGroup {
  worker: QueueWorkerOption;
  activeAssignment: AssignmentQueueItem | null;
  pendingQueue: AssignmentQueueItem[];
  completedAssignments: AssignmentQueueItem[];
}

export interface AdminAssignmentsData {
  configured: boolean;
  globalAutoAssignEnabled: boolean;
  workers: QueueWorkerOption[];
  designs: QueueDesignOption[];
  combinations: QueueCombinationOption[];
  assignments: AssignmentQueueItem[];
  workerQueues: WorkerQueueGroup[];
}

export async function getAdminAssignmentsData(): Promise<AdminAssignmentsData> {
  const configured = isSupabaseServerConfigured();
  if (!configured) {
    return {
      configured: false,
      globalAutoAssignEnabled: true,
      workers: [],
      designs: [],
      combinations: [],
      assignments: [],
      workerQueues: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      globalAutoAssignEnabled: true,
      workers: [],
      designs: [],
      combinations: [],
      assignments: [],
      workerQueues: [],
    };
  }

  const [workersRes, designsRes, combinationsRes, assignmentsRes, queuesRes, settingsRes] =
    await Promise.all([
      supabase
        .from("workers")
        .select(
          "id, worker_code, loom_number, is_active, is_queue_paused, profiles(full_name)"
        )
        .order("worker_code", { ascending: true }),
      supabase
        .from("saree_designs")
        .select(
          "id, design_code, saree_name, default_combination_id, weaving_instructions, is_active"
        )
        .order("design_code", { ascending: true }),
      supabase
        .from("colour_combinations")
        .select(
          "id, combination_code, name, body_colour_name, body_colour_hex, border_colour_name, border_colour_hex, pallu_colour_name, pallu_colour_hex, weaving_instructions"
        )
        .order("combination_code", { ascending: true }),
      supabase
        .from("assignments")
        .select(
          "id, assignment_code, worker_id, design_id, combination_id, weaving_instructions_snapshot, status, created_at, assigned_at, started_at, submitted_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("worker_assignment_queues")
        .select("assignment_id, queue_sequence, queue_state"),
      supabase
        .from("admin_settings")
        .select("global_auto_assign_enabled")
        .limit(1)
        .maybeSingle(),
    ]);

  const workers: QueueWorkerOption[] = (workersRes.data ?? []).map((w) => {
    const profRaw = Array.isArray(w.profiles) ? w.profiles[0] : w.profiles;
    const fullName =
      profRaw && typeof profRaw === "object" && "full_name" in profRaw
        ? String(profRaw.full_name)
        : String(w.worker_code);
    return {
      id: String(w.id),
      workerCode: String(w.worker_code),
      fullName,
      loomNumber: String(w.loom_number),
      isActive: Boolean(w.is_active),
      isQueuePaused: Boolean(w.is_queue_paused),
    };
  });

  const designs: QueueDesignOption[] = (designsRes.data ?? []).map((d) => ({
    id: String(d.id),
    designCode: String(d.design_code),
    sareeName: String(d.saree_name),
    defaultCombinationId: d.default_combination_id
      ? String(d.default_combination_id)
      : null,
    weavingInstructions: String(d.weaving_instructions ?? ""),
    isActive: Boolean(d.is_active),
  }));

  const combinations: QueueCombinationOption[] = (
    combinationsRes.data ?? []
  ).map((c) => ({
    id: String(c.id),
    combinationCode: String(c.combination_code),
    name: String(c.name),
    bodyColourName: String(c.body_colour_name),
    bodyColourHex: String(c.body_colour_hex),
    borderColourName: String(c.border_colour_name),
    borderColourHex: String(c.border_colour_hex),
    palluColourName: String(c.pallu_colour_name),
    palluColourHex: String(c.pallu_colour_hex),
    weavingInstructions: String(c.weaving_instructions ?? ""),
  }));

  const workerMap = new Map(workers.map((w) => [w.id, w]));
  const designMap = new Map(designs.map((d) => [d.id, d]));
  const combMap = new Map(combinations.map((c) => [c.id, c]));
  const queueMap = new Map(
    (queuesRes.data ?? []).map((q) => [
      String(q.assignment_id),
      {
        queueSequence: Number(q.queue_sequence),
        queueState: String(q.queue_state) as QueueState,
      },
    ])
  );

  const assignments: AssignmentQueueItem[] = (assignmentsRes.data ?? []).map(
    (a) => {
      const worker = workerMap.get(String(a.worker_id));
      const design = designMap.get(String(a.design_id));
      const comb = combMap.get(String(a.combination_id));
      const q = queueMap.get(String(a.id));

      return {
        id: String(a.id),
        assignmentCode: String(a.assignment_code),
        workerId: String(a.worker_id),
        workerCode: worker?.workerCode ?? "—",
        workerName: worker?.fullName ?? "Worker",
        loomNumber: worker?.loomNumber ?? "—",
        designId: String(a.design_id),
        designCode: design?.designCode ?? "",
        designName: design?.sareeName ?? "Saree Design",
        combinationId: String(a.combination_id),
        combinationCode: comb?.combinationCode ?? "",
        combinationName: comb?.name ?? "Colour Combination",
        bodyColourName: comb?.bodyColourName ?? "Body",
        bodyColourHex: comb?.bodyColourHex ?? "#6B0F1A",
        borderColourName: comb?.borderColourName ?? "Border",
        borderColourHex: comb?.borderColourHex ?? "#C69749",
        palluColourName: comb?.palluColourName ?? "Pallu",
        palluColourHex: comb?.palluColourHex ?? "#4A0810",
        weavingInstructions: String(a.weaving_instructions_snapshot ?? ""),
        status: String(a.status) as AssignmentStatus,
        queueSequence: q?.queueSequence ?? null,
        queueState: q?.queueState ?? null,
        createdAt: String(a.created_at),
        assignedAt: a.assigned_at ? String(a.assigned_at) : null,
        startedAt: a.started_at ? String(a.started_at) : null,
        submittedAt: a.submitted_at ? String(a.submitted_at) : null,
      };
    }
  );

  const activeStatuses = new Set<AssignmentStatus>([
    "ASSIGNED",
    "ACCEPTED",
    "IN PROGRESS",
  ]);
  const completedStatuses = new Set<AssignmentStatus>([
    "COMPLETION SUBMITTED",
    "VERIFIED",
    "REJECTED",
  ]);

  const workerQueues: WorkerQueueGroup[] = workers.map((worker) => {
    const items = assignments.filter((a) => a.workerId === worker.id);
    const activeAssignment =
      items.find((a) => activeStatuses.has(a.status)) ?? null;
    const pendingQueue = items
      .filter((a) => a.status === "QUEUED")
      .sort((x, y) => (x.queueSequence ?? 9999) - (y.queueSequence ?? 9999));
    const completedAssignments = items.filter((a) =>
      completedStatuses.has(a.status)
    );

    return {
      worker,
      activeAssignment,
      pendingQueue,
      completedAssignments,
    };
  });

  const globalAutoAssignEnabled =
    settingsRes.data && "global_auto_assign_enabled" in settingsRes.data
      ? Boolean(settingsRes.data.global_auto_assign_enabled)
      : true;

  return {
    configured: true,
    globalAutoAssignEnabled,
    workers,
    designs,
    combinations,
    assignments,
    workerQueues,
  };
}
