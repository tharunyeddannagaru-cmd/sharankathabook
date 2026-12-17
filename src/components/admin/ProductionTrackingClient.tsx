"use client";

import * as React from "react";
import { Activity, Camera, Clock, Search } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { ProductionReportsBundle } from "@/lib/reports/table";
import type { AssignmentStatus } from "@/types/domain";

const ALL_STATUSES: AssignmentStatus[] = [
  "QUEUED",
  "ASSIGNED",
  "ACCEPTED",
  "IN PROGRESS",
  "COMPLETION SUBMITTED",
  "VERIFIED",
  "REJECTED",
  "CANCELLED",
];

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export function ProductionTrackingClient({
  bundle,
}: {
  bundle: ProductionReportsBundle;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundle.trackingRows.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.assignmentCode.toLowerCase().includes(q) ||
        r.workerName.toLowerCase().includes(q) ||
        r.workerCode.toLowerCase().includes(q) ||
        r.designName.toLowerCase().includes(q)
      );
    });
  }, [bundle.trackingRows, search, statusFilter]);

  const inProgress = bundle.trackingRows.filter(
    (r) => r.status === "IN PROGRESS"
  ).length;
  const queued = bundle.trackingRows.filter((r) => r.status === "QUEUED").length;
  const verified = bundle.trackingRows.filter(
    (r) => r.status === "VERIFIED"
  ).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
          Real-Time Loom Lifecycle
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
          Production Tracking
        </h1>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Currently Weaving"
          value={inProgress}
          hint="Status: IN PROGRESS"
          icon={Activity}
          tone="maroon"
        />
        <StatCard
          label="Pending in Queue"
          value={queued}
          hint="Status: QUEUED"
          icon={Clock}
          tone="gold"
        />
        <StatCard
          label="Verified Output"
          value={verified}
          hint="Status: VERIFIED"
          tone="emerald"
        />
      </section>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center">
          <div>
            <CardTitle>Assignment Lifecycle Ledger</CardTitle>
            <CardDescription>
              Start timestamps, completion timestamps, duration, and
              verification across all statuses
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-gold-700 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search assignment, worker..."
                className="w-48 rounded-xl border border-gold-500/40 bg-ivory-50 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              aria-label="Filter tracking by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All 8 Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Assignment</th>
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Design</th>
                <th className="py-3 px-4">Started</th>
                <th className="py-3 px-4">Completed</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Photo</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No production tracking entries found yet.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-maroon-900">
                      {row.assignmentCode}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-maroon-900">
                        {row.workerName}
                      </p>
                      <p className="text-charcoal-500">
                        {row.workerCode} &bull; {row.loomNumber}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold">{row.designName}</p>
                      <p className="text-charcoal-500">{row.combinationName}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-600">
                      {row.startedAt
                        ? new Date(row.startedAt).toLocaleString("en-IN")
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-600">
                      {row.submittedAt
                        ? new Date(row.submittedAt).toLocaleString("en-IN")
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {formatDuration(row.durationSeconds)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {row.hasPhoto ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <Camera className="h-3.5 w-3.5" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-charcoal-400">No</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Transition Timeline */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent Production Transition Logs</CardTitle>
            <CardDescription>
              Chronological audit of every state change across all 11 looms
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-2.5 px-4">Assignment</th>
                <th className="py-2.5 px-4">Worker</th>
                <th className="py-2.5 px-4">Transition</th>
                <th className="py-2.5 px-4">Notes</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {bundle.recentLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 px-4 text-center text-charcoal-500"
                  >
                    No production state transitions logged yet.
                  </td>
                </tr>
              ) : (
                bundle.recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono font-bold text-maroon-900">
                      {log.assignmentCode}
                    </td>
                    <td className="py-2.5 px-4">{log.workerName}</td>
                    <td className="py-2.5 px-4">
                      <span className="text-charcoal-500">
                        {log.fromStatus ?? "NEW"} &rarr;{" "}
                      </span>
                      <StatusBadge status={log.toStatus} />
                    </td>
                    <td className="py-2.5 px-4 text-charcoal-600">
                      {log.notes ?? "—"}
                    </td>
                    <td className="py-2.5 px-4 text-charcoal-500">
                      {new Date(log.loggedAt).toLocaleString("en-IN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
