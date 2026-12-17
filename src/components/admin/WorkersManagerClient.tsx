"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  History,
  KeyRound,
  Phone,
  Plus,
  Power,
  Search,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import {
  createWorkerAction,
  resetWorkerPasswordAction,
  toggleWorkerStatusAction,
  updateWorkerAction,
  type WorkerActionResult,
} from "@/app/admin/workers/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/FormFields";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  AdminWorkerDirectoryData,
  AdminWorkerRecord,
} from "@/lib/admin/workers";

const LOOM_SLOTS = Array.from({ length: 11 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  return {
    workerCode: `W-${num}`,
    loomNumber: `Loom ${num}`,
    defaultUsername: `worker${num}`,
  };
});

const initialActionState: WorkerActionResult = { ok: false };

export function WorkersManagerClient({
  data,
}: {
  data: AdminWorkerDirectoryData;
}) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [createOpen, setCreateOpen] = React.useState(false);
  const [prefillSlot, setPrefillSlot] = React.useState<{
    workerCode: string;
    loomNumber: string;
    defaultUsername: string;
  } | null>(null);
  const [editingWorker, setEditingWorker] =
    React.useState<AdminWorkerRecord | null>(null);
  const [resettingWorker, setResettingWorker] =
    React.useState<AdminWorkerRecord | null>(null);
  const [statusFeedback, setStatusFeedback] =
    React.useState<WorkerActionResult | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const [createState, createFormAction, createPending] = React.useActionState(
    async (prev: WorkerActionResult, formData: FormData) => {
      const res = await createWorkerAction(prev, formData);
      if (res.ok) {
        setCreateOpen(false);
        setStatusFeedback(res);
      }
      return res;
    },
    initialActionState
  );
  const [updateState, updateFormAction, updatePending] = React.useActionState(
    async (prev: WorkerActionResult, formData: FormData) => {
      const res = await updateWorkerAction(prev, formData);
      if (res.ok) {
        setEditingWorker(null);
        setStatusFeedback(res);
      }
      return res;
    },
    initialActionState
  );
  const [resetState, resetFormAction, resetPending] = React.useActionState(
    async (prev: WorkerActionResult, formData: FormData) => {
      const res = await resetWorkerPasswordAction(prev, formData);
      if (res.ok) {
        setResettingWorker(null);
        setStatusFeedback(res);
      }
      return res;
    },
    initialActionState
  );

  const filteredWorkers = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.workers.filter((w) => {
      if (statusFilter === "ACTIVE" && !w.isActive) return false;
      if (statusFilter === "INACTIVE" && w.isActive) return false;
      if (!q) return true;
      return (
        w.fullName.toLowerCase().includes(q) ||
        w.workerCode.toLowerCase().includes(q) ||
        w.loomNumber.toLowerCase().includes(q) ||
        w.username.toLowerCase().includes(q) ||
        (w.phoneE164 ?? "").toLowerCase().includes(q)
      );
    });
  }, [data.workers, search, statusFilter]);

  const activeCount = data.workers.filter((w) => w.isActive).length;
  const inactiveCount = data.workers.length - activeCount;

  async function handleToggleStatus(worker: AdminWorkerRecord) {
    setStatusFeedback(null);
    setTogglingId(worker.id);
    try {
      const res = await toggleWorkerStatusAction(worker.id, !worker.isActive);
      setStatusFeedback(res);
    } finally {
      setTogglingId(null);
    }
  }

  function openCreateForSlot(slot?: {
    workerCode: string;
    loomNumber: string;
    defaultUsername: string;
  }) {
    setPrefillSlot(slot ?? null);
    setCreateOpen(true);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            11 Power Loom Workforce
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Worker Management
          </h1>
        </div>
        <Button
          variant="primary"
          size="md"
          onClick={() => openCreateForSlot()}
        >
          <Plus className="h-4 w-4" />
          Add Worker Account
        </Button>
      </div>

      {!data.serviceRoleConfigured ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Server Admin Key Pending:</strong> Creating worker Auth
            accounts and resetting passwords requires{" "}
            <code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code> in{" "}
            <code className="font-mono">.env.local</code> (Phase 11).
          </div>
        </div>
      ) : null}

      {statusFeedback?.message || statusFeedback?.error ? (
        <div
          className={`rounded-2xl border p-3.5 text-xs sm:text-sm flex items-center gap-2 ${
            statusFeedback.ok
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-300 bg-red-50 text-red-900"
          }`}
        >
          {statusFeedback.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusFeedback.message ?? statusFeedback.error}</span>
        </div>
      ) : null}

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Provisioned Workers"
          value={`${data.workers.length} / 11`}
          hint="Target: Loom 01 – Loom 11"
          icon={Users}
          tone="maroon"
        />
        <StatCard
          label="Active Workers"
          value={activeCount}
          hint="Can receive & weave sarees"
          icon={UserCheck}
          tone="emerald"
        />
        <StatCard
          label="Inactive Workers"
          value={inactiveCount}
          hint="History preserved permanently"
          icon={UserX}
          tone="amber"
        />
      </section>

      {/* 11 Power Loom Slot Overview */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>11 Power Loom Allocation Matrix</CardTitle>
            <CardDescription>
              Quick view of Worker 01 – Worker 11 mapped to Loom 01 – Loom 11
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {LOOM_SLOTS.map((slot) => {
            const assigned = data.workers.find(
              (w) => w.workerCode === slot.workerCode
            );
            return (
              <div
                key={slot.workerCode}
                className="rounded-xl border border-gold-500/35 bg-ivory-50 p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <p className="text-[11px] font-mono font-bold text-gold-700">
                    {slot.workerCode} &bull; {slot.loomNumber}
                  </p>
                  <p className="text-xs font-bold text-maroon-900 truncate mt-0.5">
                    {assigned ? assigned.fullName : "Unassigned Slot"}
                  </p>
                </div>
                {assigned ? (
                  <Link
                    href={`/admin/workers/${assigned.id}`}
                    className="text-[11px] font-semibold text-maroon-700 hover:underline"
                  >
                    Open Profile &rarr;
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => openCreateForSlot(slot)}
                    className="text-left text-[11px] font-semibold text-gold-700 hover:text-maroon-900 cursor-pointer"
                  >
                    + Provision
                  </button>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Worker Directory Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center">
          <div>
            <CardTitle>Worker Profiles &amp; Controls</CardTitle>
            <CardDescription>
              Edit profiles, reset passwords, toggle account status, and inspect
              history
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="h-3.5 w-3.5 text-gold-700 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search worker, username, phone..."
                className="w-full sm:w-60 rounded-xl border border-gold-500/40 bg-ivory-50 pl-8 pr-3 py-1.5 text-xs text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-maroon-700/20"
              />
            </div>
            <select
              aria-label="Filter workers by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "ACTIVE" | "INACTIVE"
                )
              }
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs text-charcoal-900"
            >
              <option value="ALL">All Workers</option>
              <option value="ACTIVE">Active Only</option>
              <option value="INACTIVE">Inactive Only</option>
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Username &amp; Phone</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Current Saree</th>
                <th className="py-3 px-4 text-right">Completed / Pending</th>
                <th className="py-3 px-4 text-right">Actions</th>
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
                      ? "No workers created yet. Click \"Add Worker Account\" or a slot above once Supabase is connected."
                      : "No workers match your search or status filter."}
                  </td>
                </tr>
              ) : (
                filteredWorkers.map((worker) => (
                  <tr key={worker.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-maroon-900">
                        {worker.fullName}
                      </p>
                      <p className="text-xs text-charcoal-500">
                        {worker.workerCode} &bull; {worker.loomNumber}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-mono font-semibold text-charcoal-900">
                        @{worker.username}
                      </p>
                      <p className="text-charcoal-500 inline-flex items-center gap-1 mt-0.5">
                        <Phone className="h-3 w-3 text-gold-700" />
                        {worker.phoneE164 ?? "No phone"}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge
                        status={worker.isActive ? "ACTIVE" : "INACTIVE"}
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col items-start gap-1">
                        {worker.currentAssignmentCode ? (
                          <span className="text-xs font-mono font-semibold text-maroon-900">
                            {worker.currentAssignmentCode}
                          </span>
                        ) : null}
                        <StatusBadge status={worker.currentAssignmentStatus} />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-semibold tabular-nums">
                      <span className="text-emerald-800">
                        {worker.completedCount}
                      </span>{" "}
                      /{" "}
                      <span className="text-maroon-900">
                        {worker.pendingCount}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/admin/workers/${worker.id}`}>
                          <Button variant="secondary" size="sm" title="History">
                            <History className="h-3.5 w-3.5" />
                          </Button>
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          title="Edit Profile"
                          onClick={() => setEditingWorker(worker)}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          title="Reset Password"
                          onClick={() => setResettingWorker(worker)}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant={worker.isActive ? "danger" : "success"}
                          size="sm"
                          disabled={togglingId === worker.id}
                          title={
                            worker.isActive
                              ? "Deactivate Worker"
                              : "Activate Worker"
                          }
                          onClick={() => handleToggleStatus(worker)}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Create Worker Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Create Worker Account
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={createFormAction} className="p-5 space-y-3.5">
              {createState.error ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {createState.error}
                </p>
              ) : null}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  name="workerCode"
                  label="Worker Code"
                  defaultValue={prefillSlot?.workerCode ?? "W-01"}
                  placeholder="W-01"
                  required
                />
                <Input
                  name="loomNumber"
                  label="Assigned Loom"
                  defaultValue={prefillSlot?.loomNumber ?? "Loom 01"}
                  placeholder="Loom 01"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  name="fullName"
                  label="Worker Full Name"
                  placeholder="e.g. Ramesh Kumar"
                  required
                />
                <Input
                  name="username"
                  label="Username"
                  defaultValue={prefillSlot?.defaultUsername ?? ""}
                  placeholder="worker01"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  name="phoneE164"
                  label="WhatsApp Phone (E.164)"
                  placeholder="+919876543210"
                  required
                />
                <Input
                  name="email"
                  type="email"
                  label="Auth Email (Optional)"
                  placeholder="worker01@company.com"
                />
              </div>

              <Input
                name="password"
                type="password"
                label="Initial Password (Min 8 chars)"
                placeholder="Set temporary login password"
                minLength={8}
                required
              />

              <label className="flex items-center gap-2 text-xs text-charcoal-700 pt-1">
                <input
                  type="checkbox"
                  name="whatsappOptIn"
                  defaultChecked
                  className="rounded border-gold-500 text-maroon-700"
                />
                Worker has opted in to receive WhatsApp assignment notifications
              </label>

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
                  disabled={createPending}
                >
                  {createPending ? "Creating..." : "Create Worker"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Edit Worker Modal */}
      {editingWorker ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Edit {editingWorker.workerCode}
              </h2>
              <button
                type="button"
                onClick={() => setEditingWorker(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={updateFormAction} className="p-5 space-y-3.5">
              <input type="hidden" name="workerId" value={editingWorker.id} />
              {updateState.error ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {updateState.error}
                </p>
              ) : null}

              <Input
                name="fullName"
                label="Worker Name"
                defaultValue={editingWorker.fullName}
                required
              />
              <Input
                name="loomNumber"
                label="Assigned Loom"
                defaultValue={editingWorker.loomNumber}
                required
              />
              <Input
                name="phoneE164"
                label="WhatsApp Phone (E.164)"
                defaultValue={editingWorker.phoneE164 ?? ""}
                placeholder="+919876543210"
                required
              />
              <label className="flex items-center gap-2 text-xs text-charcoal-700">
                <input
                  type="checkbox"
                  name="whatsappOptIn"
                  defaultChecked={editingWorker.whatsappOptIn}
                  className="rounded border-gold-500"
                />
                WhatsApp notifications opt-in enabled
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-ivory-300">
                <Button
                  variant="secondary"
                  onClick={() => setEditingWorker(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={updatePending}
                >
                  {updatePending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Reset Password Modal */}
      {resettingWorker ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Reset Password: {resettingWorker.workerCode}
              </h2>
              <button
                type="button"
                onClick={() => setResettingWorker(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={resetFormAction} className="p-5 space-y-3.5">
              <input
                type="hidden"
                name="workerId"
                value={resettingWorker.id}
              />
              {resetState.error ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {resetState.error}
                </p>
              ) : null}
              <p className="text-xs text-charcoal-600">
                Setting a new password for{" "}
                <strong>{resettingWorker.fullName}</strong> (@
                {resettingWorker.username}).
              </p>
              <Input
                name="newPassword"
                type="password"
                label="New Password (Min 8 chars)"
                placeholder="Enter new strong password"
                minLength={8}
                required
              />
              <div className="flex justify-end gap-2 pt-3 border-t border-ivory-300">
                <Button
                  variant="secondary"
                  onClick={() => setResettingWorker(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="gold" disabled={resetPending}>
                  {resetPending ? "Resetting..." : "Confirm Password Reset"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
