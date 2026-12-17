import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { AssignmentStatus } from "@/types/domain";

export interface CompletedSubmissionRecord {
  assignmentId: string;
  assignmentCode: string;
  workerId: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  designName: string;
  combinationName: string;
  bodyColourHex: string;
  borderColourHex: string;
  palluColourHex: string;
  status: AssignmentStatus;
  startedAt: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  rejectionReason: string | null;
  productionDurationSeconds: number | null;
  photoId: string | null;
  photoPath: string | null;
  photoSignedUrl: string | null;
  photoUploadedAt: string | null;
}

export interface CompletedSubmissionsData {
  configured: boolean;
  workers: Array<{
    id: string;
    workerCode: string;
    workerName: string;
    loomNumber: string;
  }>;
  submissions: CompletedSubmissionRecord[];
}

export async function getCompletedSubmissionsData(): Promise<CompletedSubmissionsData> {
  const configured = isSupabaseServerConfigured();
  if (!configured) {
    return { configured: false, workers: [], submissions: [] };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, workers: [], submissions: [] };
  }

  const [workersRes, assignmentsRes, photosRes] = await Promise.all([
    supabase
      .from("workers")
      .select("id, worker_code, loom_number, profiles(full_name)")
      .order("worker_code", { ascending: true }),
    supabase
      .from("assignments")
      .select(
        `
        id, assignment_code, worker_id, status, started_at, submitted_at, verified_at, rejection_reason, production_duration_seconds,
        saree_designs(saree_name),
        colour_combinations(name, body_colour_hex, border_colour_hex, pallu_colour_hex)
      `
      )
      .in("status", ["COMPLETION SUBMITTED", "VERIFIED", "REJECTED"])
      .order("submitted_at", { ascending: false })
      .limit(150),
    supabase
      .from("completion_photos")
      .select("id, assignment_id, storage_path, uploaded_at")
      .order("uploaded_at", { ascending: false }),
  ]);

  const workers = (workersRes.data ?? []).map((w) => {
    const profRaw = Array.isArray(w.profiles) ? w.profiles[0] : w.profiles;
    const workerName =
      profRaw && typeof profRaw === "object" && "full_name" in profRaw
        ? String(profRaw.full_name)
        : String(w.worker_code);
    return {
      id: String(w.id),
      workerCode: String(w.worker_code),
      workerName,
      loomNumber: String(w.loom_number),
    };
  });

  const workerMap = new Map(workers.map((w) => [w.id, w]));

  const latestPhotoByAssignment = new Map<
    string,
    { id: string; path: string; uploadedAt: string }
  >();
  for (const p of photosRes.data ?? []) {
    const aid = String(p.assignment_id);
    if (!latestPhotoByAssignment.has(aid)) {
      latestPhotoByAssignment.set(aid, {
        id: String(p.id),
        path: String(p.storage_path),
        uploadedAt: String(p.uploaded_at),
      });
    }
  }

  const adminClient = createAdminSupabaseClient();
  const storageClient = adminClient ?? supabase;

  const rawAssignments = assignmentsRes.data ?? [];
  const submissions: CompletedSubmissionRecord[] = [];

  for (const row of rawAssignments) {
    const assignmentId = String(row.id);
    const worker = workerMap.get(String(row.worker_id));
    const designRaw = Array.isArray(row.saree_designs)
      ? row.saree_designs[0]
      : row.saree_designs;
    const designObj =
      designRaw && typeof designRaw === "object"
        ? (designRaw as Record<string, unknown>)
        : {};
    const combRaw = Array.isArray(row.colour_combinations)
      ? row.colour_combinations[0]
      : row.colour_combinations;
    const combObj =
      combRaw && typeof combRaw === "object"
        ? (combRaw as Record<string, unknown>)
        : {};

    const photo = latestPhotoByAssignment.get(assignmentId);
    let photoSignedUrl: string | null = null;
    if (photo) {
      const { data: signedData } = await storageClient.storage
        .from("completion-photos")
        .createSignedUrl(photo.path, 3600);
      photoSignedUrl = signedData?.signedUrl ?? null;
    }

    submissions.push({
      assignmentId,
      assignmentCode: String(row.assignment_code),
      workerId: String(row.worker_id),
      workerCode: worker?.workerCode ?? "—",
      workerName: worker?.workerName ?? "Worker",
      loomNumber: worker?.loomNumber ?? "—",
      designName: String(designObj.saree_name ?? "Saree Design"),
      combinationName: String(combObj.name ?? "Colour Combination"),
      bodyColourHex: String(combObj.body_colour_hex ?? "#6B0F1A"),
      borderColourHex: String(combObj.border_colour_hex ?? "#C69749"),
      palluColourHex: String(combObj.pallu_colour_hex ?? "#4A0810"),
      status: String(row.status) as AssignmentStatus,
      startedAt: row.started_at ? String(row.started_at) : null,
      submittedAt: row.submitted_at ? String(row.submitted_at) : null,
      verifiedAt: row.verified_at ? String(row.verified_at) : null,
      rejectionReason: row.rejection_reason
        ? String(row.rejection_reason)
        : null,
      productionDurationSeconds:
        typeof row.production_duration_seconds === "number"
          ? row.production_duration_seconds
          : null,
      photoId: photo?.id ?? null,
      photoPath: photo?.path ?? null,
      photoSignedUrl,
      photoUploadedAt: photo?.uploadedAt ?? null,
    });
  }

  return {
    configured: true,
    workers,
    submissions,
  };
}
