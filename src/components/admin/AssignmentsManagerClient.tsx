"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ListOrdered,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  cancelPendingAssignmentAction,
  createAssignmentsAction,
  editPendingAssignmentAction,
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
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AdminAssignmentsData,
  AssignmentQueueItem,
} from "@/lib/admin/assignments";

interface DraftEntry {
  assignmentCode: string;
  designId: string;
  combinationId: string;
  weavingInstructions: string;
}

const initialActionState: AssignmentActionResult = { ok: false };

function suggestAssignmentCode(existingCount: number, offset: number): string {
  return `PL-${String(existingCount + offset + 1).padStart(3, "0")}`;
}

export function AssignmentsManagerClient({
  data,
  initialWorkerId,
  initialDesignId,
  initialCombinationId,
}: {
  data: AdminAssignmentsData;
  initialWorkerId?: string;
  initialDesignId?: string;
  initialCombinationId?: string;
}) {
  const [search, setSearch] = React.useState("");
  const [workerFilter, setWorkerFilter] = React.useState("ALL");
  const [statusGroup, setStatusGroup] = React.useState<
    "ALL" | "ACTIVE" | "QUEUED" | "COMPLETED" | "CANCELLED"
  >("ALL");

  const activeDesigns = React.useMemo(
    () => data.designs.filter((d) => d.isActive),
    [data.designs]
  );

  const buildDefaultEntry = React.useCallback(
    (offset: number): DraftEntry => {
      const chosenDesign =
        activeDesigns.find((d) => d.id === initialDesignId) ??
        activeDesigns[0] ??
        data.designs[0];
      const chosenComb =
        data.combinations.find((c) => c.id === initialCombinationId) ??
        data.combinations.find(
          (c) => c.id === chosenDesign?.defaultCombinationId
        ) ??
        data.combinations[0];

      return {
        assignmentCode: suggestAssignmentCode(data.assignments.length, offset),
        designId: chosenDesign?.id ?? "",
        combinationId: chosenComb?.id ?? "",
        weavingInstructions:
          chosenDesign?.weavingInstructions ??
          chosenComb?.weavingInstructions ??
          "Follow standard saree border and pallu weaving sequence.",
      };
    },
    [
      activeDesigns,
      data.assignments.length,
      data.combinations,
      data.designs,
      initialCombinationId,
      initialDesignId,
    ]
  );

  const [createOpen, setCreateOpen] = React.useState(
    Boolean(initialWorkerId || initialDesignId || initialCombinationId)
  );
  const [selectedWorkerId, setSelectedWorkerId] = React.useState(
    initialWorkerId ?? data.workers[0]?.id ?? ""
  );
  const [draftEntries, setDraftEntries] = React.useState<DraftEntry[]>(() => [
    buildDefaultEntry(0),
  ]);
  const [editingItem, setEditingItem] =
    React.useState<AssignmentQueueItem | null>(null);
  const [feedback, setFeedback] =
    React.useState<AssignmentActionResult | null>(null);
  const [isSubmittingBatch, setIsSubmittingBatch] = React.useState(false);
  const [cancellingId, setCancellingId] = React.useState<string | null>(null);

  const [editState, editFormAction, editPending] = React.useActionState(
    async (prev: AssignmentActionResult, formData: FormData) => {
      const res = await editPendingAssignmentAction(prev, formData);
      if (res.ok) {
        setEditingItem(null);
        setFeedback(res);
      }
      return res;
    },
    initialActionState
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeSet = new Set(["ASSIGNED", "ACCEPTED", "IN PROGRESS"]);
    const completedSet = new Set([
      "COMPLETION SUBMITTED",
      "VERIFIED",
      "REJECTED",
    ]);

    return data.assignments.filter((item) => {
      if (workerFilter !== "ALL" && item.workerId !== workerFilter) {
        return false;
      }
      if (statusGroup === "ACTIVE" && !activeSet.has(item.status)) return false;
      if (statusGroup === "QUEUED" && item.status !== "QUEUED") return false;
      if (statusGroup === "COMPLETED" && !completedSet.has(item.status))
        return false;
      if (statusGroup === "CANCELLED" && item.status !== "CANCELLED")
        return false;
      if (!q) return true;
      return (
        item.assignmentCode.toLowerCase().includes(q) ||
        item.workerName.toLowerCase().includes(q) ||
        item.workerCode.toLowerCase().includes(q) ||
        item.designName.toLowerCase().includes(q) ||
        item.combinationName.toLowerCase().includes(q)
      );
    });
  }, [data.assignments, search, statusGroup, workerFilter]);

  function openCreateModal() {
    setDraftEntries([buildDefaultEntry(0)]);
    setCreateOpen(true);
  }

  function addBatchRow() {
    setDraftEntries((prev) => [...prev, buildDefaultEntry(prev.length)]);
  }

  function removeBatchRow(index: number) {
    setDraftEntries((prev) => prev.filter((_, idx) => idx !== index));
  }

  function updateBatchRow(index: number, patch: Partial<DraftEntry>) {
    setDraftEntries((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, ...patch };
        if (patch.designId) {
          const design = data.designs.find((d) => d.id === patch.designId);
          if (design) {
            if (design.defaultCombinationId) {
              next.combinationId = design.defaultCombinationId;
            }
            if (design.weavingInstructions) {
              next.weavingInstructions = design.weavingInstructions;
            }
          }
        }
        return next;
      })
    );
  }

  async function handleBatchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFeedback(null);
    setIsSubmittingBatch(true);
    try {
      const res = await createAssignmentsAction(selectedWorkerId, draftEntries);
      setFeedback(res);
      if (res.ok) {
        setCreateOpen(false);
      }
    } finally {
      setIsSubmittingBatch(false);
    }
  }

  async function handleCancelPending(item: AssignmentQueueItem) {
    setFeedback(null);
    setCancellingId(item.id);
    try {
      const res = await cancelPendingAssignmentAction(item.id, item.workerId);
      setFeedback(res);
    } finally {
      setCancellingId(null);
    }
  }

  const activeCount = data.assignments.filter((a) =>
    ["ASSIGNED", "ACCEPTED", "IN PROGRESS"].includes(a.status)
  ).length;
  const queuedCount = data.assignments.filter(
    (a) => a.status === "QUEUED"
  ).length;
  const completedCount = data.assignments.filter((a) =>
    ["COMPLETION SUBMITTED", "VERIFIED"].includes(a.status)
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Production Dispatch &amp; Queuing
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Saree Assignment Management
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/queues">
            <Button variant="secondary" size="md">
              <ListOrdered className="h-4 w-4" />
              Worker Queues
            </Button>
          </Link>
          <Button variant="primary" size="md" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Assignments
          </Button>
        </div>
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

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Active Loom Sarees"
          value={activeCount}
          hint="Assigned / In Progress"
          icon={ClipboardList}
          tone="maroon"
        />
        <StatCard
          label="Pending in Queues"
          value={queuedCount}
          hint="Ready for auto-assignment"
          icon={ListOrdered}
          tone="gold"
        />
        <StatCard
          label="Completed"
          value={completedCount}
          hint="Submitted / Verified"
          tone="emerald"
        />
      </section>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center">
          <div>
            <CardTitle>All Saree Assignments</CardTitle>
            <CardDescription>
              View active, pending, completed, and cancelled assignments across
              all 11 workers
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="h-3.5 w-3.5 text-gold-700 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PL-001, worker, design..."
                className="w-full sm:w-52 rounded-xl border border-gold-500/40 bg-ivory-50 pl-8 pr-3 py-1.5 text-xs text-charcoal-900"
              />
            </div>
            <select
              aria-label="Filter by worker"
              value={workerFilter}
              onChange={(e) => setWorkerFilter(e.target.value)}
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Workers</option>
              {data.workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.workerCode} – {w.fullName}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status group"
              value={statusGroup}
              onChange={(e) =>
                setStatusGroup(
                  e.target.value as
                    | "ALL"
                    | "ACTIVE"
                    | "QUEUED"
                    | "COMPLETED"
                    | "CANCELLED"
                )
              }
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Only</option>
              <option value="QUEUED">Pending Queued</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Assignment</th>
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Saree Design &amp; Colours</th>
                <th className="py-3 px-4">Queue Seq</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    {data.assignments.length === 0
                      ? "No assignments created yet. Click \"Add Assignments\" to queue sarees for any worker."
                      : "No assignments match your selected filters."}
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-maroon-900">
                      {item.assignmentCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-maroon-900 text-xs sm:text-sm">
                        {item.workerName}
                      </p>
                      <p className="text-xs text-charcoal-500">
                        {item.workerCode} &bull; {item.loomNumber}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-charcoal-900 text-xs sm:text-sm">
                        {item.designName}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-charcoal-500 mt-0.5">
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{ backgroundColor: item.bodyColourHex }}
                        />
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{ backgroundColor: item.borderColourHex }}
                        />
                        <span
                          className="h-3 w-3 rounded-sm border border-black/20"
                          style={{ backgroundColor: item.palluColourHex }}
                        />
                        <span className="truncate">{item.combinationName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono">
                      {item.status === "QUEUED" && item.queueSequence
                        ? `#${item.queueSequence}`
                        : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {item.status === "QUEUED" ? (
                          <>
                            <Button
                              variant="secondary"
                              size="sm"
                              title="Edit pending assignment"
                              onClick={() => setEditingItem(item)}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              title="Cancel pending assignment"
                              disabled={cancellingId === item.id}
                              onClick={() => handleCancelPending(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : (
                          <span className="text-[11px] text-charcoal-400">
                            Locked
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Batch Add Assignments Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden my-8">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Queue Saree Assignments
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleBatchSubmit}
              className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              <Select
                label="Target Worker & Power Loom"
                value={selectedWorkerId}
                onChange={(e) => setSelectedWorkerId(e.target.value)}
                required
              >
                {data.workers.length === 0 ? (
                  <option value="">No workers provisioned yet</option>
                ) : (
                  data.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.workerCode} – {w.loomNumber} ({w.fullName})
                      {w.isQueuePaused ? " [Queue Paused]" : ""}
                    </option>
                  ))
                )}
              </Select>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-maroon-900">
                    Assignments to Add ({draftEntries.length})
                  </p>
                  <Button variant="secondary" size="sm" onClick={addBatchRow}>
                    <Plus className="h-3.5 w-3.5" />
                    Add Another Saree
                  </Button>
                </div>

                {draftEntries.map((entry, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-gold-500/40 bg-ivory-50 p-3.5 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-maroon-900">
                        Queue Entry #{idx + 1}
                      </span>
                      {draftEntries.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeBatchRow(idx)}
                          className="text-xs text-red-700 hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-maroon-900">
                          Assignment ID
                        </label>
                        <input
                          value={entry.assignmentCode}
                          onChange={(e) =>
                            updateBatchRow(idx, {
                              assignmentCode: e.target.value.toUpperCase(),
                            })
                          }
                          placeholder="PL-001"
                          required
                          className="w-full rounded-lg border border-gold-500/40 bg-white px-2.5 py-2 font-mono text-xs uppercase"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-maroon-900">
                          Saree Design
                        </label>
                        <select
                          value={entry.designId}
                          onChange={(e) =>
                            updateBatchRow(idx, { designId: e.target.value })
                          }
                          required
                          className="w-full rounded-lg border border-gold-500/40 bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="">Select design...</option>
                          {data.designs.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.designCode} – {d.sareeName}
                              {!d.isActive ? " (Inactive)" : ""}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-maroon-900">
                          Colour Combination
                        </label>
                        <select
                          value={entry.combinationId}
                          onChange={(e) =>
                            updateBatchRow(idx, {
                              combinationId: e.target.value,
                            })
                          }
                          required
                          className="w-full rounded-lg border border-gold-500/40 bg-white px-2.5 py-2 text-xs"
                        >
                          <option value="">Select colours...</option>
                          {data.combinations.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.combinationCode} – {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-maroon-900">
                        Weaving Instructions Snapshot
                      </label>
                      <textarea
                        value={entry.weavingInstructions}
                        onChange={(e) =>
                          updateBatchRow(idx, {
                            weavingInstructions: e.target.value,
                          })
                        }
                        rows={2}
                        required
                        className="w-full rounded-lg border border-gold-500/40 bg-white px-2.5 py-2 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-ivory-300">
                <Button
                  variant="secondary"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={isSubmittingBatch || data.workers.length === 0}
                >
                  {isSubmittingBatch ? "Queueing..." : "Save to Worker Queue"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit Pending Assignment Modal */}
      {editingItem ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Edit Pending {editingItem.assignmentCode}
              </h2>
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
                  {editPending ? "Updating..." : "Update Pending Assignment"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
