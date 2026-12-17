"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  PauseCircle,
  Play,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  promoteNextQueuedForWorkerAction,
  toggleGlobalAutoAssignAction,
  type EngineActionResult,
} from "@/app/admin/auto-assignment/actions";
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
import type { AutoAssignmentControlData } from "@/lib/admin/auto-assignment";

export function AutoAssignmentClient({
  data,
}: {
  data: AutoAssignmentControlData;
}) {
  const [feedback, setFeedback] = React.useState<EngineActionResult | null>(
    null
  );
  const [togglingGlobal, setTogglingGlobal] = React.useState(false);
  const [promotingWorkerId, setPromotingWorkerId] = React.useState<string | null>(
    null
  );

  async function handleGlobalToggle() {
    setFeedback(null);
    setTogglingGlobal(true);
    try {
      const res = await toggleGlobalAutoAssignAction(
        !data.globalAutoAssignEnabled
      );
      setFeedback(res);
    } finally {
      setTogglingGlobal(false);
    }
  }

  async function handlePromoteNext(workerId: string) {
    setFeedback(null);
    setPromotingWorkerId(workerId);
    try {
      const res = await promoteNextQueuedForWorkerAction(workerId);
      setFeedback(res);
    } finally {
      setPromotingWorkerId(null);
    }
  }

  const readyToAdvanceCount = data.workers.filter(
    (w) => w.isActive && !w.isQueuePaused && w.queuedCount > 0
  ).length;
  const emptyQueueCount = data.workers.filter(
    (w) => w.isActive && w.queuedCount === 0
  ).length;
  const pausedCount = data.workers.filter((w) => w.isQueuePaused).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Atomic Queue Advancement Engine
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Automatic Assignment Management
          </h1>
        </div>
        <Button
          variant={data.globalAutoAssignEnabled ? "danger" : "success"}
          size="md"
          disabled={togglingGlobal}
          onClick={handleGlobalToggle}
        >
          {data.globalAutoAssignEnabled ? (
            <>
              <PauseCircle className="h-4 w-4" />
              Pause Global Auto-Assign
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Resume Global Auto-Assign
            </>
          )}
        </Button>
      </div>

      {feedback?.message || feedback?.error ? (
        <div
          className={`rounded-2xl border p-3.5 text-xs sm:text-sm flex items-center gap-2 ${
            feedback.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.message ?? feedback.error}</span>
        </div>
      ) : null}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Global Engine"
          value={data.globalAutoAssignEnabled ? "ACTIVE" : "PAUSED"}
          hint="Master auto-assignment switch"
          icon={Zap}
          tone={data.globalAutoAssignEnabled ? "emerald" : "amber"}
        />
        <StatCard
          label="Mandatory Photo Gate"
          value={data.requirePhotoBeforeDone ? "ENFORCED" : "OPTIONAL"}
          hint="Photo required before next saree"
          icon={ShieldCheck}
          tone="maroon"
        />
        <StatCard
          label="Queues Ready"
          value={readyToAdvanceCount}
          hint="Unpaused workers with queued sarees"
          tone="gold"
        />
        <StatCard
          label="Empty / Paused"
          value={`${emptyQueueCount} / ${pausedCount}`}
          hint="Empty queues vs paused looms"
          tone="amber"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Per-Loom Auto-Assignment Readiness</CardTitle>
            <CardDescription>
              Next queued saree activates atomically when a worker uploads a
              photo and submits DONE
            </CardDescription>
          </div>
          <Link href="/admin/queues">
            <Button variant="secondary" size="sm">
              Manage Queues
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Active Assignment</th>
                <th className="py-3 px-4">Next in Queue</th>
                <th className="py-3 px-4">Auto-Assign State</th>
                <th className="py-3 px-4 text-right">Manual Trigger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {data.workers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No worker queues found yet. Provision workers (Phase 6) and
                    apply Phase 11 database migrations to monitor live engine
                    state.
                  </td>
                </tr>
              ) : (
                data.workers.map((w) => {
                  const canManualPromote =
                    data.globalAutoAssignEnabled &&
                    w.isActive &&
                    !w.isQueuePaused &&
                    !w.activeAssignmentCode &&
                    w.queuedCount > 0;

                  return (
                    <tr key={w.workerId} className="hover:bg-ivory-50/70">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-maroon-900">
                          {w.workerName}
                        </p>
                        <p className="text-xs text-charcoal-500">
                          {w.workerCode} &bull; {w.loomNumber}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        {w.activeAssignmentCode ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-maroon-900">
                              {w.activeAssignmentCode}
                            </span>
                            <StatusBadge
                              status={
                                (w.activeStatus as
                                  | "ASSIGNED"
                                  | "ACCEPTED"
                                  | "IN PROGRESS") ?? "ASSIGNED"
                              }
                            />
                          </div>
                        ) : (
                          <StatusBadge status="WAITING FOR NEXT SAREE" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {w.nextQueuedCode ? (
                          <span>
                            <strong className="font-mono text-maroon-900">
                              {w.nextQueuedCode}
                            </strong>{" "}
                            ({w.queuedCount} total)
                          </span>
                        ) : (
                          <span className="text-amber-800 font-medium">
                            Queue Empty
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {w.isQueuePaused || !data.globalAutoAssignEnabled ? (
                          <StatusBadge status="PAUSED" />
                        ) : !w.isActive ? (
                          <StatusBadge status="INACTIVE" />
                        ) : (
                          <StatusBadge status="ACTIVE" />
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canManualPromote ? (
                          <Button
                            variant="gold"
                            size="sm"
                            disabled={promotingWorkerId === w.workerId}
                            onClick={() => handlePromoteNext(w.workerId)}
                          >
                            <Zap className="h-3.5 w-3.5" />
                            Activate Next
                          </Button>
                        ) : (
                          <span className="text-[11px] text-charcoal-400">
                            Automatic
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Recent Engine &amp; Queue Audit Logs</CardTitle>
            <CardDescription>
              Immutable server-recorded assignment, pause, and completion events
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Entity</th>
                <th className="py-2.5 px-4">Details</th>
                <th className="py-2.5 px-4">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {data.recentAuditLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 px-4 text-center text-xs text-charcoal-500"
                  >
                    No audit log events recorded yet.
                  </td>
                </tr>
              ) : (
                data.recentAuditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-4 font-mono text-xs font-bold text-maroon-900">
                      {log.action}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-charcoal-700">
                      {log.entityType}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] text-charcoal-500 max-w-xs truncate">
                      {JSON.stringify(log.metadata)}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-charcoal-500">
                      {new Date(log.createdAt).toLocaleString("en-IN")}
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
