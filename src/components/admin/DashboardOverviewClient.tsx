"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  Hourglass,
  Layers,
  PauseCircle,
  Sparkles,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { DashboardOverviewData } from "@/lib/admin/dashboard";

interface DashboardOverviewClientProps {
  data: DashboardOverviewData;
  initialQuery?: string;
}

export function DashboardOverviewClient({
  data,
  initialQuery = "",
}: DashboardOverviewClientProps) {
  const [searchTerm, setSearchTerm] = React.useState(initialQuery);
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "INACTIVE" | "WAITING"
  >("ALL");

  const filteredWorkers = React.useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return data.workers.filter((w) => {
      if (statusFilter === "ACTIVE" && w.accountStatus !== "ACTIVE") {
        return false;
      }
      if (statusFilter === "INACTIVE" && w.accountStatus !== "INACTIVE") {
        return false;
      }
      if (
        statusFilter === "WAITING" &&
        w.currentAssignmentStatus !== "WAITING FOR NEXT SAREE"
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.workerName.toLowerCase().includes(q) ||
        w.workerCode.toLowerCase().includes(q) ||
        w.loomNumber.toLowerCase().includes(q) ||
        (w.currentAssignmentCode ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.workers, searchTerm, statusFilter]);

  const maxDaily = Math.max(
    1,
    ...data.dailyProduction.map((point) => point.completed)
  );

  const m = data.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Admin Control Centre
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Production Dashboard Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/combinations">
            <Button variant="secondary" size="sm">
              Colour Library
            </Button>
          </Link>
          <Link href="/admin/assignments">
            <Button variant="primary" size="sm">
              New Assignment
            </Button>
          </Link>
        </div>
      </div>

      {/* 10 Required Dashboard Statistics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total Workers"
          value={m.totalWorkers}
          hint="Target: 11 Looms"
          icon={Users}
          tone="maroon"
        />
        <StatCard
          label="Active Workers"
          value={m.activeWorkers}
          hint="Enabled accounts"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Inactive Workers"
          value={m.inactiveWorkers}
          hint="Disabled accounts"
          icon={UserX}
          tone="amber"
        />
        <StatCard
          label="Total Sarees Assigned"
          value={m.totalSareesAssigned}
          hint="Non-cancelled"
          icon={ClipboardList}
          tone="maroon"
        />
        <StatCard
          label="Sarees In Progress"
          value={m.sareesInProgress}
          hint="Currently weaving"
          icon={Activity}
          tone="gold"
        />
        <StatCard
          label="Awaiting Completion"
          value={m.sareesAwaitingCompletion}
          hint="Assigned / Accepted"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Completed Sarees"
          value={m.completedSarees}
          hint="Submitted & Verified"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Waiting for Next Saree"
          value={m.workersWaitingForNextSaree}
          hint="Empty worker queues"
          icon={Hourglass}
          tone="amber"
        />
        <StatCard
          label="Pending Assignments"
          value={m.pendingAssignments}
          hint="Queued for auto-assign"
          icon={Layers}
          tone="gold"
        />
        <StatCard
          label="Today's Production"
          value={m.todaysProduction}
          hint="Completed today"
          icon={Sparkles}
          tone="maroon"
        />
      </section>

      {/* Analytics + Quick Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>7-Day Production Analytics</CardTitle>
              <CardDescription>
                Daily saree completions recorded across all 11 power looms
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-52 flex items-end justify-between gap-3 pt-4">
              {data.dailyProduction.map((day) => {
                const heightPct = Math.round((day.completed / maxDaily) * 100);
                return (
                  <div
                    key={day.dateLabel}
                    className="flex-1 flex flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-xs font-bold text-maroon-900 tabular-nums">
                      {day.completed}
                    </span>
                    <div className="w-full max-w-[44px] h-32 rounded-t-xl bg-ivory-200 border border-gold-500/25 flex items-end overflow-hidden">
                      <div
                        className="w-full skb-royal-gradient rounded-t-lg transition-all"
                        style={{
                          height: `${Math.max(heightPct, day.completed > 0 ? 12 : 4)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-charcoal-500 whitespace-nowrap">
                      {day.dateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Workflow Breakdown</CardTitle>
              <CardDescription>Real-time queue &amp; loom distribution</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              {
                label: "In Progress",
                value: m.sareesInProgress,
                barClass: "bg-maroon-700",
              },
              {
                label: "Awaiting Completion",
                value: m.sareesAwaitingCompletion,
                barClass: "bg-gold-500",
              },
              {
                label: "Queued Pending",
                value: m.pendingAssignments,
                barClass: "bg-amber-500",
              },
              {
                label: "Completed Total",
                value: m.completedSarees,
                barClass: "bg-emerald-600",
              },
            ].map((item) => {
              const total = Math.max(
                1,
                m.sareesInProgress +
                  m.sareesAwaitingCompletion +
                  m.pendingAssignments +
                  m.completedSarees
              );
              const pct = Math.round((item.value / total) * 100);
              return (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-charcoal-700">
                      {item.label}
                    </span>
                    <span className="font-bold text-maroon-900 tabular-nums">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-ivory-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${item.barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      {/* Live 11-Worker Loom Status Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <CardTitle>Worker &amp; Power Loom Status</CardTitle>
            <CardDescription>
              Live assignment status across individual worker queues
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter worker or loom..."
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20"
            />
            <select
              aria-label="Filter worker status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "ACTIVE" | "INACTIVE" | "WAITING"
                )
              }
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs text-charcoal-900 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
              <option value="WAITING">Waiting for Next Saree</option>
            </select>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Current Saree</th>
                <th className="py-3 px-4">Queue</th>
                <th className="py-3 px-4 text-right">Pending</th>
                <th className="py-3 px-4 text-right">Completed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {filteredWorkers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    {data.workers.length === 0
                      ? "No worker records found yet. Worker accounts (Worker 01 – Worker 11) will appear here once provisioned in Phase 6 & Phase 11."
                      : "No workers match the selected filter."}
                  </td>
                </tr>
              ) : (
                filteredWorkers.map((worker) => (
                  <tr key={worker.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-maroon-900">
                        {worker.workerName}
                      </p>
                      <p className="text-xs text-charcoal-500">
                        {worker.workerCode} &bull; {worker.loomNumber}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={worker.accountStatus} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        {worker.currentAssignmentCode ? (
                          <span className="text-xs font-mono font-semibold text-maroon-900">
                            {worker.currentAssignmentCode}
                          </span>
                        ) : null}
                        <StatusBadge status={worker.currentAssignmentStatus} />
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {worker.isQueuePaused ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                          <PauseCircle className="h-3.5 w-3.5" />
                          Paused
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-emerald-800">
                          Auto-Ready
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {worker.pendingCount}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-maroon-900 tabular-nums">
                      {worker.completedCount}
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
