import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type {
  DesignSummaryRow,
  EfficiencySummaryRow,
  PeriodSummaryRow,
  ProductionLogRow,
  ProductionReportsBundle,
  TrackingRow,
  WorkerSummaryRow,
} from "@/lib/reports/table";
import type { AssignmentStatus } from "@/types/domain";

function getIsoWeekLabel(date: Date): string {
  const tmp = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function summarizeByPeriod(
  rows: TrackingRow[],
  keyFn: (isoDate: string) => string
): PeriodSummaryRow[] {
  const buckets = new Map<
    string,
    {
      completed: number;
      verified: number;
      rejected: number;
      durSum: number;
      durCount: number;
    }
  >();

  for (const r of rows) {
    if (!r.submittedAt) continue;
    const key = keyFn(r.submittedAt);
    const cur = buckets.get(key) ?? {
      completed: 0,
      verified: 0,
      rejected: 0,
      durSum: 0,
      durCount: 0,
    };
    cur.completed++;
    if (r.status === "VERIFIED") cur.verified++;
    if (r.status === "REJECTED") cur.rejected++;
    if (typeof r.durationSeconds === "number") {
      cur.durSum += r.durationSeconds;
      cur.durCount++;
    }
    buckets.set(key, cur);
  }

  return Array.from(buckets.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([period, v]) => ({
      period,
      completedCount: v.completed,
      verifiedCount: v.verified,
      rejectedCount: v.rejected,
      avgDurationMinutes:
        v.durCount > 0 ? Math.round(v.durSum / v.durCount / 60) : 0,
    }));
}

export async function getProductionReportsBundle(filters?: {
  fromDate?: string;
  toDate?: string;
}): Promise<ProductionReportsBundle> {
  const configured = isSupabaseServerConfigured();
  const empty: ProductionReportsBundle = {
    configured,
    trackingRows: [],
    recentLogs: [],
    dailyReport: [],
    weeklyReport: [],
    monthlyReport: [],
    workerReport: [],
    designReport: [],
    pendingReport: [],
    completedReport: [],
    efficiencyReport: [],
  };

  if (!configured) return empty;
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { ...empty, configured: false };

  const [workersRes, designsRes, assignmentsRes, photosRes, logsRes] =
    await Promise.all([
      supabase
        .from("workers")
        .select("id, worker_code, loom_number, profiles(full_name)")
        .order("worker_code", { ascending: true }),
      supabase
        .from("saree_designs")
        .select("id, design_code, saree_name")
        .order("design_code", { ascending: true }),
      supabase
        .from("assignments")
        .select(
          `
          id, assignment_code, worker_id, design_id, status, assigned_at, started_at, submitted_at, verified_at, production_duration_seconds, created_at,
          saree_designs(design_code, saree_name),
          colour_combinations(name)
        `
        )
        .order("created_at", { ascending: false }),
      supabase.from("completion_photos").select("assignment_id"),
      supabase
        .from("production_logs")
        .select(
          "id, assignment_id, worker_id, from_status, to_status, notes, logged_at"
        )
        .order("logged_at", { ascending: false })
        .limit(60),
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
  const photoAssignmentIds = new Set(
    (photosRes.data ?? []).map((p) => String(p.assignment_id))
  );

  const fromIso = filters?.fromDate ? `${filters.fromDate}T00:00:00.000Z` : null;
  const toIso = filters?.toDate ? `${filters.toDate}T23:59:59.999Z` : null;

  const allTrackingRows: TrackingRow[] = (assignmentsRes.data ?? [])
    .filter((a) => {
      const refDate = String(a.submitted_at ?? a.assigned_at ?? a.created_at);
      if (fromIso && refDate < fromIso) return false;
      if (toIso && refDate > toIso) return false;
      return true;
    })
    .map((a) => {
      const worker = workerMap.get(String(a.worker_id));
      const dRaw = Array.isArray(a.saree_designs)
        ? a.saree_designs[0]
        : a.saree_designs;
      const dObj =
        dRaw && typeof dRaw === "object"
          ? (dRaw as Record<string, unknown>)
          : {};
      const cRaw = Array.isArray(a.colour_combinations)
        ? a.colour_combinations[0]
        : a.colour_combinations;
      const cObj =
        cRaw && typeof cRaw === "object"
          ? (cRaw as Record<string, unknown>)
          : {};

      return {
        id: String(a.id),
        assignmentCode: String(a.assignment_code),
        workerId: String(a.worker_id),
        workerCode: worker?.workerCode ?? "—",
        workerName: worker?.workerName ?? "Worker",
        loomNumber: worker?.loomNumber ?? "—",
        designName: String(dObj.saree_name ?? "Saree Design"),
        combinationName: String(cObj.name ?? "Colour Combination"),
        status: String(a.status) as AssignmentStatus,
        assignedAt: a.assigned_at ? String(a.assigned_at) : null,
        startedAt: a.started_at ? String(a.started_at) : null,
        submittedAt: a.submitted_at ? String(a.submitted_at) : null,
        verifiedAt: a.verified_at ? String(a.verified_at) : null,
        durationSeconds:
          typeof a.production_duration_seconds === "number"
            ? a.production_duration_seconds
            : null,
        hasPhoto: photoAssignmentIds.has(String(a.id)),
      };
    });

  const assignmentCodeMap = new Map(
    allTrackingRows.map((r) => [r.id, r.assignmentCode])
  );

  const recentLogs: ProductionLogRow[] = (logsRes.data ?? []).map((l) => {
    const worker = workerMap.get(String(l.worker_id));
    return {
      id: String(l.id),
      assignmentCode:
        assignmentCodeMap.get(String(l.assignment_id)) ??
        String(l.assignment_id).slice(0, 8),
      workerName: worker
        ? `${worker.workerName} (${worker.workerCode})`
        : "Worker",
      fromStatus: l.from_status
        ? (String(l.from_status) as AssignmentStatus)
        : null,
      toStatus: String(l.to_status) as AssignmentStatus,
      notes: l.notes ? String(l.notes) : null,
      loggedAt: String(l.logged_at),
    };
  });

  const completedStatuses = new Set<AssignmentStatus>([
    "COMPLETION SUBMITTED",
    "VERIFIED",
    "REJECTED",
  ]);
  const pendingStatuses = new Set<AssignmentStatus>([
    "QUEUED",
    "ASSIGNED",
    "ACCEPTED",
    "IN PROGRESS",
  ]);

  const completedReport = allTrackingRows.filter((r) =>
    completedStatuses.has(r.status)
  );
  const pendingReport = allTrackingRows.filter((r) =>
    pendingStatuses.has(r.status)
  );

  const dailyReport = summarizeByPeriod(completedReport, (iso) =>
    iso.slice(0, 10)
  );
  const weeklyReport = summarizeByPeriod(completedReport, (iso) =>
    getIsoWeekLabel(new Date(iso))
  );
  const monthlyReport = summarizeByPeriod(completedReport, (iso) =>
    iso.slice(0, 7)
  );

  const workerReport: WorkerSummaryRow[] = workers.map((w) => {
    const rows = allTrackingRows.filter((r) => r.workerId === w.id);
    const comp = rows.filter((r) => completedStatuses.has(r.status));
    const durs = comp
      .map((r) => r.durationSeconds)
      .filter((d): d is number => typeof d === "number");
    const avgMin =
      durs.length > 0
        ? Math.round(durs.reduce((s, d) => s + d, 0) / durs.length / 60)
        : 0;

    return {
      workerCode: w.workerCode,
      workerName: w.workerName,
      loomNumber: w.loomNumber,
      activeCount: rows.filter((r) =>
        ["ASSIGNED", "ACCEPTED", "IN PROGRESS"].includes(r.status)
      ).length,
      pendingCount: rows.filter((r) => r.status === "QUEUED").length,
      completedCount: comp.length,
      verifiedCount: rows.filter((r) => r.status === "VERIFIED").length,
      rejectedCount: rows.filter((r) => r.status === "REJECTED").length,
      avgDurationMinutes: avgMin,
    };
  });

  const designReport: DesignSummaryRow[] = (designsRes.data ?? []).map((d) => {
    const rows = allTrackingRows.filter(
      (r) => r.designName === String(d.saree_name)
    );
    const comp = rows.filter((r) => completedStatuses.has(r.status));
    const durs = comp
      .map((r) => r.durationSeconds)
      .filter((x): x is number => typeof x === "number");
    return {
      designCode: String(d.design_code),
      sareeName: String(d.saree_name),
      completedCount: comp.length,
      pendingCount: rows.filter((r) => pendingStatuses.has(r.status)).length,
      avgDurationMinutes:
        durs.length > 0
          ? Math.round(durs.reduce((s, x) => s + x, 0) / durs.length / 60)
          : 0,
    };
  });

  const efficiencyReport: EfficiencySummaryRow[] = workerReport.map((w) => ({
    workerCode: w.workerCode,
    workerName: w.workerName,
    loomNumber: w.loomNumber,
    totalCompleted: w.completedCount,
    verifiedRatePct:
      w.completedCount > 0
        ? Math.round((w.verifiedCount / w.completedCount) * 100)
        : 0,
    avgWeavingMinutes: w.avgDurationMinutes,
    currentQueueDepth: w.pendingCount,
  }));

  return {
    configured: true,
    trackingRows: allTrackingRows,
    recentLogs,
    dailyReport,
    weeklyReport,
    monthlyReport,
    workerReport,
    designReport,
    pendingReport,
    completedReport,
    efficiencyReport,
  };
}
