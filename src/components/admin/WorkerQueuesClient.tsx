"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  ListOrdered,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  cancelPendingAssignmentAction,
  editPendingAssignmentAction,
  moveQueueItemAction,
  toggleWorkerQueuePauseAction,
  type AssignmentActionResult,
} from "@/app/admin/assignments/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Select, Textarea } from "@/components/ui/FormFields";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AdminAssignmentsData,
  AssignmentQueueItem,
} from "@/lib/admin/assignments";

const initialEditState: AssignmentActionResult = { ok: false };

export function WorkerQueuesClient({ data }: { data: AdminAssignmentsData }) {
  const [feedback, setFeedback] =
    React.useState<AssignmentActionResult | null>(null);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [editingItem, setEditingItem] =
    React.useState<AssignmentQueueItem | null>(null);

  const [editState, editFormAction, editPending] = React.useActionState(
    async (prev: AssignmentActionResult, formData: FormData) => {
      const res = await editPendingAssignmentAction(prev, formData);
      if (res.ok) {
        setEditingItem(null);
        setFeedback(res);
      }
      return res;
    },
    initialEditState
  );

  async function handleMove(
    workerId: string,
    assignmentId: string,
    direction: "up" | "down"
  ) {
    setFeedback(null);
    setBusyKey(`${assignmentId}-${direction}`);
    try {
      const res = await moveQueueItemAction(workerId, assignmentId, direction);
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCancel(item: AssignmentQueueItem) {
    setFeedback(null);
    setBusyKey(`cancel-${item.id}`);
    try {
      const res = await cancelPendingAssignmentAction(item.id, item.workerId);
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleTogglePause(workerId: string, currentPaused: boolean) {
    setFeedback(null);
    setBusyKey(`pause-${workerId}`);
    try {
      const res = await toggleWorkerQueuePauseAction(workerId, !currentPaused);
      setFeedback(res);
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Independent Loom Queues
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Worker Assignment Queues
          </h1>
        </div>
        <Link href="/admin/assignments">
          <Button variant="primary" size="md">
            <Plus className="h-4 w-4" />
            Add Assignments to Queue
          </Button>
        </Link>
      </div>

      {!data.globalAutoAssignEnabled ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 flex items-center justify-between gap-3">
          <span>
            <strong>Global Automatic Assignment is Paused:</strong> Completed
            sarees will not advance queues automatically until resumed.
          </span>
          <Link href="/admin/auto-assignment">
            <Button variant="secondary" size="sm">
              Manage Global Pause
            </Button>
          </Link>
        </div>
      ) : null}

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

      {data.workerQueues.length === 0 ? (
        <Card>
          <CardContent className="py-12 px-6 text-center space-y-3">
            <ListOrdered className="h-10 w-10 text-gold-600 mx-auto" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              No Worker Queues Yet
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 max-w-md mx-auto">
              Provision Worker 01 – Worker 11 in Worker Management (Phase 6 &amp;
              Phase 11) to manage each worker&apos;s independent assignment
              queue.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {data.workerQueues.map((group) => {
            const { worker, activeAssignment, pendingQueue, completedAssignments } =
              group;
            return (
              <Card key={worker.id} className="flex flex-col">
                <CardHeader>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-maroon-100 text-maroon-900">
                        {worker.workerCode} &bull; {worker.loomNumber}
                      </span>
                      <StatusBadge
                        status={
                          worker.isQueuePaused
                            ? "PAUSED"
                            : worker.isActive
                            ? "ACTIVE"
                            : "INACTIVE"
                        }
                      />
                    </div>
                    <CardTitle className="mt-1">{worker.fullName}</CardTitle>
                    <CardDescription>
                      {pendingQueue.length} queued &bull;{" "}
                      {completedAssignments.length} completed
                    </CardDescription>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant={worker.isQueuePaused ? "success" : "secondary"}
                      size="sm"
                      disabled={busyKey === `pause-${worker.id}`}
                      onClick={() =>
                        handleTogglePause(worker.id, worker.isQueuePaused)
                      }
                    >
                      {worker.isQueuePaused ? (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          Pause
                        </>
                      )}
                    </Button>
                    <Link href={`/admin/assignments?workerId=${worker.id}`}>
                      <Button variant="gold" size="sm">
                        <Plus className="h-3.5 w-3.5" />
                        Queue
                      </Button>
                    </Link>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 flex-1">
                  {/* Active Assignment */}
                  <div className="rounded-xl border border-gold-500/40 bg-ivory-50 p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-gold-700 mb-1.5">
                      Currently Active on Loom
                    </p>
                    {activeAssignment ? (
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-bold text-maroon-900">
                            {activeAssignment.assignmentCode}
                          </p>
                          <p className="text-sm font-semibold text-charcoal-900 truncate">
                            {activeAssignment.designName}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs text-charcoal-600 mt-0.5">
                            <span
                              className="h-3 w-3 rounded-sm border border-black/20"
                              style={{
                                backgroundColor: activeAssignment.bodyColourHex,
                              }}
                            />
                            <span
                              className="h-3 w-3 rounded-sm border border-black/20"
                              style={{
                                backgroundColor:
                                  activeAssignment.borderColourHex,
                              }}
                            />
                            <span className="truncate">
                              {activeAssignment.combinationName}
                            </span>
                          </div>
                        </div>
                        <StatusBadge status={activeAssignment.status} />
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-charcoal-500">
                          No active saree assigned
                        </span>
                        <StatusBadge status="WAITING FOR NEXT SAREE" />
                      </div>
                    )}
                  </div>

                  {/* Pending Queue */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                      Pending Queue Sequence ({pendingQueue.length})
                    </p>
                    {pendingQueue.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-ivory-300 p-3 text-center text-xs text-charcoal-500">
                        Queue is empty. Add sarees so automatic next-saree
                        assignment runs smoothly.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {pendingQueue.map((item, idx) => (
                          <li
                            key={item.id}
                            className="rounded-xl border border-ivory-300 bg-white px-3 py-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0 flex items-center gap-2.5">
                              <span className="h-6 w-6 rounded-full bg-maroon-100 text-maroon-900 text-xs font-bold flex items-center justify-center shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-mono font-bold text-maroon-900">
                                  {item.assignmentCode} &bull;{" "}
                                  <span className="font-sans font-semibold text-charcoal-900">
                                    {item.designName}
                                  </span>
                                </p>
                                <div className="flex items-center gap-1.5 text-[11px] text-charcoal-500 truncate mt-0.5">
                                  <span
                                    className="h-2.5 w-2.5 rounded-sm border border-black/20 shrink-0"
                                    style={{
                                      backgroundColor: item.bodyColourHex,
                                    }}
                                  />
                                  <span
                                    className="h-2.5 w-2.5 rounded-sm border border-black/20 shrink-0"
                                    style={{
                                      backgroundColor: item.borderColourHex,
                                    }}
                                  />
                                  <span
                                    className="h-2.5 w-2.5 rounded-sm border border-black/20 shrink-0"
                                    style={{
                                      backgroundColor: item.palluColourHex,
                                    }}
                                  />
                                  <span className="truncate">
                                    {item.combinationName}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label="Edit queued assignment"
                                title="Edit pending saree & colour combination"
                                onClick={() => setEditingItem(item)}
                                className="rounded-lg border border-ivory-300 p-1.5 text-maroon-900 hover:bg-ivory-100 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move up"
                                disabled={
                                  idx === 0 ||
                                  busyKey === `${item.id}-up`
                                }
                                onClick={() =>
                                  handleMove(worker.id, item.id, "up")
                                }
                                className="rounded-lg border border-ivory-300 p-1.5 text-maroon-900 hover:bg-ivory-100 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move down"
                                disabled={
                                  idx === pendingQueue.length - 1 ||
                                  busyKey === `${item.id}-down`
                                }
                                onClick={() =>
                                  handleMove(worker.id, item.id, "down")
                                }
                                className="rounded-lg border border-ivory-300 p-1.5 text-maroon-900 hover:bg-ivory-100 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel queued assignment"
                                disabled={busyKey === `cancel-${item.id}`}
                                onClick={() => handleCancel(item)}
                                className="rounded-lg border border-red-200 p-1.5 text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Pending Queue Item Modal */}
      {editingItem ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <div>
                <p className="text-[11px] font-mono text-gold-400">
                  {editingItem.workerCode} &bull; {editingItem.loomNumber}
                </p>
                <h2 className="font-display text-lg font-bold">
                  Edit Pending {editingItem.assignmentCode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={editFormAction} className="p-5 space-y-3.5">
              <input
                type="hidden"
                name="assignmentId"
                value={editingItem.id}
              />
              {editState.error ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {editState.error}
                </p>
              ) : null}

              <Select
                name="designId"
                label="Saree Design"
                defaultValue={editingItem.designId}
                required
              >
                {data.designs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.designCode} – {d.sareeName}
                  </option>
                ))}
              </Select>

              <Select
                name="combinationId"
                label="Colour Combination"
                defaultValue={editingItem.combinationId}
                required
              >
                {data.combinations.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.combinationCode} – {c.name}
                  </option>
                ))}
              </Select>

              <Textarea
                name="weavingInstructions"
                label="Weaving Instructions"
                defaultValue={editingItem.weavingInstructions}
                required
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-ivory-300">
                <Button
                  variant="secondary"
                  onClick={() => setEditingItem(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={editPending}>
                  {editPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
