import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AdditionalThreadColour, AssignmentStatus } from "@/types/domain";

export interface WorkerColourDetails {
  combinationCode: string;
  combinationName: string;
  bodyName: string;
  bodyHex: string;
  borderName: string;
  borderHex: string;
  palluName: string;
  palluHex: string;
  additionalThreads: AdditionalThreadColour[];
}

export interface WorkerAssignmentDetail {
  id: string;
  assignmentCode: string;
  status: AssignmentStatus;
  designName: string;
  designCode: string;
  borderDesign: string | null;
  palluDesign: string | null;
  threadDetails: string | null;
  weavingInstructions: string;
  productionNotes: string | null;
  colour: WorkerColourDetails;
  referenceImages: Array<{ id: string; url: string; caption: string | null }>;
  assignedAt: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  productionDurationSeconds: number | null;
  completionPhotoUrl: string | null;
  rejectionReason: string | null;
}

export interface WorkerQueuePreview {
  assignmentId: string;
  assignmentCode: string;
  queueSequence: number;
  designName: string;
  colourName: string;
  bodyName: string;
  bodyHex: string;
  borderName: string;
  borderHex: string;
  palluName: string;
  palluHex: string;
  weavingInstructions: string;
}

export interface WorkerHistoryItem {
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

export interface WorkerDashboardData {
  configured: boolean;
  activeAssignment: WorkerAssignmentDetail | null;
  nextQueuedAssignment: WorkerQueuePreview | null;
  queuedCount: number;
  completedCount: number;
  recentHistory: WorkerHistoryItem[];
}

function parseAdditionalThreads(raw: unknown): AdditionalThreadColour[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { name: string; hex: string; notes?: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        "name" in item &&
        "hex" in item
    )
    .map((item) => ({
      name: String(item.name),
      hex: String(item.hex),
      notes: item.notes ? String(item.notes) : undefined,
    }));
}

function mapAssignmentRow(row: Record<string, unknown>): WorkerAssignmentDetail {
  const designRaw = Array.isArray(row.saree_designs)
    ? row.saree_designs[0]
    : row.saree_designs;
  const design =
    designRaw && typeof designRaw === "object"
      ? (designRaw as Record<string, unknown>)
      : {};

  const combRaw = Array.isArray(row.colour_combinations)
    ? row.colour_combinations[0]
    : row.colour_combinations;
  const comb =
    combRaw && typeof combRaw === "object"
      ? (combRaw as Record<string, unknown>)
      : {};

  return {
    id: String(row.id),
    assignmentCode: String(row.assignment_code),
    status: String(row.status) as AssignmentStatus,
    designName: String(design.saree_name ?? "Saree Design"),
    designCode: String(design.design_code ?? ""),
    borderDesign: design.border_design ? String(design.border_design) : null,
    palluDesign: design.pallu_design ? String(design.pallu_design) : null,
    threadDetails: design.thread_details ? String(design.thread_details) : null,
    weavingInstructions: String(
      row.weaving_instructions_snapshot ??
        comb.weaving_instructions ??
        design.weaving_instructions ??
        "Follow standard loom tension and border pick instructions."
    ),
    productionNotes: comb.production_notes
      ? String(comb.production_notes)
      : design.production_notes
      ? String(design.production_notes)
      : null,
    colour: {
      combinationCode: String(comb.combination_code ?? ""),
      combinationName: String(comb.name ?? "Assigned Colour Combination"),
      bodyName: String(comb.body_colour_name ?? "Body"),
      bodyHex: String(comb.body_colour_hex ?? "#6B0F1A"),
      borderName: String(comb.border_colour_name ?? "Border"),
      borderHex: String(comb.border_colour_hex ?? "#C69749"),
      palluName: String(comb.pallu_colour_name ?? "Pallu"),
      palluHex: String(comb.pallu_colour_hex ?? "#4A0810"),
      additionalThreads: parseAdditionalThreads(comb.additional_threads),
    },
    referenceImages: [],
    assignedAt: row.assigned_at ? String(row.assigned_at) : null,
    startedAt: row.started_at ? String(row.started_at) : null,
    submittedAt: row.submitted_at ? String(row.submitted_at) : null,
    productionDurationSeconds:
      typeof row.production_duration_seconds === "number"
        ? row.production_duration_seconds
        : null,
    completionPhotoUrl: null,
    rejectionReason: row.rejection_reason ? String(row.rejection_reason) : null,
  };
}

export async function getWorkerDashboardData(
  workerId: string | null
): Promise<WorkerDashboardData> {
  if (!isSupabaseServerConfigured() || !workerId) {
    return {
      configured: isSupabaseServerConfigured(),
      activeAssignment: null,
      nextQueuedAssignment: null,
      queuedCount: 0,
      completedCount: 0,
      recentHistory: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      activeAssignment: null,
      nextQueuedAssignment: null,
      queuedCount: 0,
      completedCount: 0,
      recentHistory: [],
    };
  }

  const [activeRes, queueRes, historyRes] = await Promise.all([
    supabase
      .from("assignments")
      .select(
        `
        id, assignment_code, status, weaving_instructions_snapshot,
        assigned_at, started_at, submitted_at, production_duration_seconds, rejection_reason,
        saree_designs(saree_name, design_code, border_design, pallu_design, thread_details, weaving_instructions, production_notes),
        colour_combinations(combination_code, name, body_colour_name, body_colour_hex, border_colour_name, border_colour_hex, pallu_colour_name, pallu_colour_hex, additional_threads, weaving_instructions, production_notes)
      `
      )
      .eq("worker_id", workerId)
      .in("status", ["ASSIGNED", "ACCEPTED", "IN PROGRESS"])
      .order("assigned_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("worker_assignment_queues")
      .select(
        `
        queue_sequence,
        assignments(
          id, assignment_code, status, weaving_instructions_snapshot,
          saree_designs(saree_name),
          colour_combinations(name, body_colour_name, body_colour_hex, border_colour_name, border_colour_hex, pallu_colour_name, pallu_colour_hex)
        )
      `
      )
      .eq("worker_id", workerId)
      .eq("queue_state", "QUEUED")
      .order("queue_sequence", { ascending: true }),
    supabase
      .from("production_history")
      .select(
        "id, assignment_id, design_name_snapshot, combination_summary_snapshot, started_at, completed_at, duration_seconds, verification_status, completion_photo_path, assignments(assignment_code)"
      )
      .eq("worker_id", workerId)
      .order("completed_at", { ascending: false })
      .limit(25),
  ]);

  const activeAssignment =
    !activeRes.error && activeRes.data
      ? mapAssignmentRow(activeRes.data as Record<string, unknown>)
      : null;

  const queueRows = !queueRes.error && queueRes.data ? queueRes.data : [];
  let nextQueuedAssignment: WorkerQueuePreview | null = null;
  if (queueRows.length > 0) {
    const first = queueRows[0] as Record<string, unknown>;
    const aRaw = Array.isArray(first.assignments)
      ? first.assignments[0]
      : first.assignments;
    if (aRaw && typeof aRaw === "object") {
      const a = aRaw as Record<string, unknown>;
      const dRaw = Array.isArray(a.saree_designs)
        ? a.saree_designs[0]
        : a.saree_designs;
      const d =
        dRaw && typeof dRaw === "object"
          ? (dRaw as Record<string, unknown>)
          : {};
      const cRaw = Array.isArray(a.colour_combinations)
        ? a.colour_combinations[0]
        : a.colour_combinations;
      const c =
        cRaw && typeof cRaw === "object"
          ? (cRaw as Record<string, unknown>)
          : {};

      nextQueuedAssignment = {
        assignmentId: String(a.id),
        assignmentCode: String(a.assignment_code),
        queueSequence: Number(first.queue_sequence ?? 1),
        designName: String(d.saree_name ?? "Queued Saree"),
        colourName: String(c.name ?? "Assigned Colours"),
        bodyName: String(c.body_colour_name ?? "Body"),
        bodyHex: String(c.body_colour_hex ?? "#6B0F1A"),
        borderName: String(c.border_colour_name ?? "Border"),
        borderHex: String(c.border_colour_hex ?? "#C69749"),
        palluName: String(c.pallu_colour_name ?? "Pallu"),
        palluHex: String(c.pallu_colour_hex ?? "#4A0810"),
        weavingInstructions: String(a.weaving_instructions_snapshot ?? ""),
      };
    }
  }

  const historyRows =
    !historyRes.error && historyRes.data ? historyRes.data : [];
  const recentHistory: WorkerHistoryItem[] = historyRows.map((h) => {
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
    activeAssignment,
    nextQueuedAssignment,
    queuedCount: queueRows.length,
    completedCount: recentHistory.length,
    recentHistory,
  };
}

export async function getWorkerAssignmentById(
  workerId: string | null,
  assignmentId: string
): Promise<WorkerAssignmentDetail | null> {
  if (!isSupabaseServerConfigured() || !workerId) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return null;
  }

  // Strictly scoped to worker_id so a worker can never view another worker's assignment.
  const { data, error } = await supabase
    .from("assignments")
    .select(
      `
      id, assignment_code, status, weaving_instructions_snapshot,
      assigned_at, started_at, submitted_at, production_duration_seconds, rejection_reason,
      saree_designs(saree_name, design_code, border_design, pallu_design, thread_details, weaving_instructions, production_notes),
      colour_combinations(combination_code, name, body_colour_name, body_colour_hex, border_colour_name, border_colour_hex, pallu_colour_name, pallu_colour_hex, additional_threads, weaving_instructions, production_notes)
    `
    )
    .eq("id", assignmentId)
    .eq("worker_id", workerId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return mapAssignmentRow(data as Record<string, unknown>);
}
