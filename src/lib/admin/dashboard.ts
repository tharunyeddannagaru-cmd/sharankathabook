import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { ExtendedStatus } from "@/components/ui/StatusBadge";

export interface DashboardMetrics {
  totalWorkers: number;
  activeWorkers: number;
  inactiveWorkers: number;
  totalSareesAssigned: number;
  sareesInProgress: number;
  sareesAwaitingCompletion: number;
  completedSarees: number;
  workersWaitingForNextSaree: number;
  pendingAssignments: number;
  todaysProduction: number;
}

export interface WorkerOverviewRow {
  id: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  accountStatus: "ACTIVE" | "INACTIVE";
  isQueuePaused: boolean;
  currentAssignmentCode: string | null;
  currentAssignmentStatus: ExtendedStatus;
  pendingCount: number;
  completedCount: number;
}

export interface DailyChartPoint {
  dateLabel: string;
  completed: number;
}

export interface DashboardOverviewData {
  configured: boolean;
  metrics: DashboardMetrics;
  workers: WorkerOverviewRow[];
  dailyProduction: DailyChartPoint[];
}

function buildEmptyLast7Days(): DailyChartPoint[] {
  const days: DailyChartPoint[] = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    days.push({
      dateLabel: d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
      }),
      completed: 0,
    });
  }
  return days;
}

const EMPTY_METRICS: DashboardMetrics = {
  totalWorkers: 0,
  activeWorkers: 0,
  inactiveWorkers: 0,
  totalSareesAssigned: 0,
  sareesInProgress: 0,
  sareesAwaitingCompletion: 0,
  completedSarees: 0,
  workersWaitingForNextSaree: 0,
  pendingAssignments: 0,
  todaysProduction: 0,
};

export async function getAdminDashboardOverview(): Promise<DashboardOverviewData> {
  if (!isSupabaseServerConfigured()) {
    return {
      configured: false,
      metrics: EMPTY_METRICS,
      workers: [],
      dailyProduction: buildEmptyLast7Days(),
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      metrics: EMPTY_METRICS,
      workers: [],
      dailyProduction: buildEmptyLast7Days(),
    };
  }

  const [workersRes, assignmentsRes] = await Promise.all([
    supabase
      .from("workers")
      .select("id, worker_code, loom_number, is_active, is_queue_paused, profiles(full_name)")
      .order("worker_code", { ascending: true }),
    supabase
      .from("assignments")
      .select("id, assignment_code, worker_id, status, submitted_at"),
  ]);

  if (workersRes.error || assignmentsRes.error) {
    return {
      configured: true,
      metrics: EMPTY_METRICS,
      workers: [],
      dailyProduction: buildEmptyLast7Days(),
    };
  }

  const workerRows = workersRes.data ?? [];
  const assignmentRows = assignmentsRes.data ?? [];

  const todayStr = new Date().toISOString().slice(0, 10);
  const chart = buildEmptyLast7Days();
  const dateMap = new Map<string, number>();

  for (const a of assignmentRows) {
    const status = String(a.status);
    if (
      (status === "COMPLETION SUBMITTED" || status === "VERIFIED") &&
      a.submitted_at
    ) {
      const isoDay = String(a.submitted_at).slice(0, 10);
      dateMap.set(isoDay, (dateMap.get(isoDay) ?? 0) + 1);
    }
  }

  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const isoDay = d.toISOString().slice(0, 10);
    chart[6 - i].completed = dateMap.get(isoDay) ?? 0;
  }

  const activeStatuses = new Set(["ASSIGNED", "ACCEPTED", "IN PROGRESS"]);
  const completedStatuses = new Set(["COMPLETION SUBMITTED", "VERIFIED"]);

  const workers: WorkerOverviewRow[] = workerRows.map((w) => {
    const workerAssignments = assignmentRows.filter(
      (a) => a.worker_id === w.id
    );
    const active = workerAssignments.find((a) =>
      activeStatuses.has(String(a.status))
    );
    const pendingCount = workerAssignments.filter(
      (a) => a.status === "QUEUED"
    ).length;
    const completedCount = workerAssignments.filter((a) =>
      completedStatuses.has(String(a.status))
    ).length;

    const profileObj = Array.isArray(w.profiles) ? w.profiles[0] : w.profiles;
    const workerName =
      profileObj && typeof profileObj === "object" && "full_name" in profileObj
        ? String(profileObj.full_name)
        : String(w.worker_code);

    return {
      id: String(w.id),
      workerCode: String(w.worker_code),
      workerName,
      loomNumber: String(w.loom_number),
      accountStatus: w.is_active ? "ACTIVE" : "INACTIVE",
      isQueuePaused: Boolean(w.is_queue_paused),
      currentAssignmentCode: active ? String(active.assignment_code) : null,
      currentAssignmentStatus: active
        ? (String(active.status) as ExtendedStatus)
        : "WAITING FOR NEXT SAREE",
      pendingCount,
      completedCount,
    };
  });

  const activeWorkers = workers.filter((w) => w.accountStatus === "ACTIVE").length;
  const inactiveWorkers = workers.length - activeWorkers;
  const workersWaiting = workers.filter(
    (w) =>
      w.accountStatus === "ACTIVE" &&
      w.currentAssignmentStatus === "WAITING FOR NEXT SAREE"
  ).length;

  const metrics: DashboardMetrics = {
    totalWorkers: workers.length,
    activeWorkers,
    inactiveWorkers,
    totalSareesAssigned: assignmentRows.filter((a) => a.status !== "CANCELLED")
      .length,
    sareesInProgress: assignmentRows.filter((a) => a.status === "IN PROGRESS")
      .length,
    sareesAwaitingCompletion: assignmentRows.filter(
      (a) => a.status === "ASSIGNED" || a.status === "ACCEPTED"
    ).length,
    completedSarees: assignmentRows.filter((a) =>
      completedStatuses.has(String(a.status))
    ).length,
    workersWaitingForNextSaree: workersWaiting,
    pendingAssignments: assignmentRows.filter((a) => a.status === "QUEUED")
      .length,
    todaysProduction: dateMap.get(todayStr) ?? 0,
  };

  return {
    configured: true,
    metrics,
    workers,
    dailyProduction: chart,
  };
}
