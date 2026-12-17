import type { AssignmentStatus } from "@/types/domain";

export type ReportType =
  | "daily"
  | "weekly"
  | "monthly"
  | "worker-wise"
  | "saree-design"
  | "pending"
  | "completed"
  | "efficiency";

export interface TrackingRow {
  id: string;
  assignmentCode: string;
  workerId: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  designName: string;
  combinationName: string;
  status: AssignmentStatus;
  assignedAt: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  verifiedAt: string | null;
  durationSeconds: number | null;
  hasPhoto: boolean;
}

export interface ProductionLogRow {
  id: string;
  assignmentCode: string;
  workerName: string;
  fromStatus: AssignmentStatus | null;
  toStatus: AssignmentStatus;
  notes: string | null;
  loggedAt: string;
}

export interface PeriodSummaryRow {
  period: string;
  completedCount: number;
  verifiedCount: number;
  rejectedCount: number;
  avgDurationMinutes: number;
}

export interface WorkerSummaryRow {
  workerCode: string;
  workerName: string;
  loomNumber: string;
  activeCount: number;
  pendingCount: number;
  completedCount: number;
  verifiedCount: number;
  rejectedCount: number;
  avgDurationMinutes: number;
}

export interface DesignSummaryRow {
  designCode: string;
  sareeName: string;
  completedCount: number;
  pendingCount: number;
  avgDurationMinutes: number;
}

export interface EfficiencySummaryRow {
  workerCode: string;
  workerName: string;
  loomNumber: string;
  totalCompleted: number;
  verifiedRatePct: number;
  avgWeavingMinutes: number;
  currentQueueDepth: number;
}

export interface ProductionReportsBundle {
  configured: boolean;
  trackingRows: TrackingRow[];
  recentLogs: ProductionLogRow[];
  dailyReport: PeriodSummaryRow[];
  weeklyReport: PeriodSummaryRow[];
  monthlyReport: PeriodSummaryRow[];
  workerReport: WorkerSummaryRow[];
  designReport: DesignSummaryRow[];
  pendingReport: TrackingRow[];
  completedReport: TrackingRow[];
  efficiencyReport: EfficiencySummaryRow[];
}

export function extractReportTable(
  bundle: ProductionReportsBundle,
  reportType: ReportType
): {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
} {
  switch (reportType) {
    case "daily":
      return {
        title: "Daily Production Report",
        headers: ["Date", "Completed", "Verified", "Rejected", "Avg Duration (min)"],
        rows: bundle.dailyReport.map((r) => [
          r.period,
          r.completedCount,
          r.verifiedCount,
          r.rejectedCount,
          r.avgDurationMinutes,
        ]),
      };
    case "weekly":
      return {
        title: "Weekly Production Report",
        headers: ["ISO Week", "Completed", "Verified", "Rejected", "Avg Duration (min)"],
        rows: bundle.weeklyReport.map((r) => [
          r.period,
          r.completedCount,
          r.verifiedCount,
          r.rejectedCount,
          r.avgDurationMinutes,
        ]),
      };
    case "monthly":
      return {
        title: "Monthly Production Report",
        headers: ["Month", "Completed", "Verified", "Rejected", "Avg Duration (min)"],
        rows: bundle.monthlyReport.map((r) => [
          r.period,
          r.completedCount,
          r.verifiedCount,
          r.rejectedCount,
          r.avgDurationMinutes,
        ]),
      };
    case "worker-wise":
      return {
        title: "Worker-wise Production Report",
        headers: [
          "Worker Code",
          "Worker Name",
          "Loom",
          "Active",
          "Pending",
          "Completed",
          "Verified",
          "Rejected",
          "Avg Min",
        ],
        rows: bundle.workerReport.map((r) => [
          r.workerCode,
          r.workerName,
          r.loomNumber,
          r.activeCount,
          r.pendingCount,
          r.completedCount,
          r.verifiedCount,
          r.rejectedCount,
          r.avgDurationMinutes,
        ]),
      };
    case "saree-design":
      return {
        title: "Saree Design Production Report",
        headers: ["Design Code", "Saree Name", "Completed", "Pending", "Avg Min"],
        rows: bundle.designReport.map((r) => [
          r.designCode,
          r.sareeName,
          r.completedCount,
          r.pendingCount,
          r.avgDurationMinutes,
        ]),
      };
    case "pending":
      return {
        title: "Pending Assignment Report",
        headers: ["Assignment", "Worker", "Loom", "Design", "Colours", "Status"],
        rows: bundle.pendingReport.map((r) => [
          r.assignmentCode,
          r.workerName,
          r.loomNumber,
          r.designName,
          r.combinationName,
          r.status,
        ]),
      };
    case "completed":
      return {
        title: "Completed Saree Report",
        headers: [
          "Assignment",
          "Worker",
          "Design",
          "Status",
          "Duration (min)",
          "Photo",
          "Submitted At",
        ],
        rows: bundle.completedReport.map((r) => [
          r.assignmentCode,
          r.workerName,
          r.designName,
          r.status,
          r.durationSeconds !== null ? Math.round(r.durationSeconds / 60) : 0,
          r.hasPhoto ? "Yes" : "No",
          r.submittedAt ?? "",
        ]),
      };
    case "efficiency":
      return {
        title: "Production Efficiency Report",
        headers: [
          "Worker Code",
          "Worker Name",
          "Loom",
          "Completed",
          "Verified Rate %",
          "Avg Weaving (min)",
          "Queue Depth",
        ],
        rows: bundle.efficiencyReport.map((r) => [
          r.workerCode,
          r.workerName,
          r.loomNumber,
          r.totalCompleted,
          `${r.verifiedRatePct}%`,
          r.avgWeavingMinutes,
          r.currentQueueDepth,
        ]),
      };
  }
}
