"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Eye,
  Images,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  rejectCompletionAction,
  verifyCompletionAction,
  type VerificationActionResult,
} from "@/app/admin/completed/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Textarea } from "@/components/ui/FormFields";
import { StatCard } from "@/components/ui/StatCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  CompletedSubmissionRecord,
  CompletedSubmissionsData,
} from "@/lib/admin/completed";

const initialState: VerificationActionResult = { ok: false };

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export function CompletedSareesClient({
  data,
}: {
  data: CompletedSubmissionsData;
}) {
  const [search, setSearch] = React.useState("");
  const [workerFilter, setWorkerFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState<
    "ALL" | "COMPLETION SUBMITTED" | "VERIFIED" | "REJECTED"
  >("ALL");
  const [dateFilter, setDateFilter] = React.useState("");
  const [inspectItem, setInspectItem] =
    React.useState<CompletedSubmissionRecord | null>(null);
  const [rejectItem, setRejectItem] =
    React.useState<CompletedSubmissionRecord | null>(null);
  const [feedback, setFeedback] =
    React.useState<VerificationActionResult | null>(null);
  const [verifyingId, setVerifyingId] = React.useState<string | null>(null);

  const [rejectState, rejectFormAction, rejectPending] = React.useActionState(
    async (prev: VerificationActionResult, formData: FormData) => {
      const res = await rejectCompletionAction(prev, formData);
      if (res.ok) {
        setRejectItem(null);
        setFeedback(res);
      }
      return res;
    },
    initialState
  );

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.submissions.filter((item) => {
      if (workerFilter !== "ALL" && item.workerId !== workerFilter) return false;
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (
        dateFilter &&
        (!item.submittedAt || !item.submittedAt.startsWith(dateFilter))
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.assignmentCode.toLowerCase().includes(q) ||
        item.workerName.toLowerCase().includes(q) ||
        item.workerCode.toLowerCase().includes(q) ||
        item.designName.toLowerCase().includes(q)
      );
    });
  }, [data.submissions, dateFilter, search, statusFilter, workerFilter]);

  async function handleVerify(assignmentId: string) {
    setFeedback(null);
    setVerifyingId(assignmentId);
    try {
      const res = await verifyCompletionAction(assignmentId);
      setFeedback(res);
      if (res.ok && inspectItem?.assignmentId === assignmentId) {
        setInspectItem(null);
      }
    } finally {
      setVerifyingId(null);
    }
  }

  const awaitingReview = data.submissions.filter(
    (s) => s.status === "COMPLETION SUBMITTED"
  ).length;
  const verifiedCount = data.submissions.filter(
    (s) => s.status === "VERIFIED"
  ).length;
  const rejectedCount = data.submissions.filter(
    (s) => s.status === "REJECTED"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Async Quality Verification (Non-Blocking)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Completed Sarees
          </h1>
        </div>
        <Link href="/admin/gallery">
          <Button variant="secondary" size="md">
            <Images className="h-4 w-4" />
            Photo Gallery View
          </Button>
        </Link>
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
          label="Awaiting Verification"
          value={awaitingReview}
          hint="Next saree already active"
          icon={Clock}
          tone="gold"
        />
        <StatCard
          label="Verified Sarees"
          value={verifiedCount}
          hint="Approved by Admin"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Rejected Submissions"
          value={rejectedCount}
          hint="Flagged with reason"
          icon={XCircle}
          tone="amber"
        />
      </section>

      <Card>
        <CardHeader className="flex-col lg:flex-row lg:items-center">
          <div>
            <CardTitle>Submitted Completions</CardTitle>
            <CardDescription>
              Verify or reject submissions without delaying worker next-saree
              queues
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-gold-700 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search PL-001, worker..."
                className="w-44 rounded-xl border border-gold-500/40 bg-ivory-50 pl-8 pr-3 py-1.5 text-xs"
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
                  {w.workerCode} – {w.workerName}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by verification status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | "ALL"
                    | "COMPLETION SUBMITTED"
                    | "VERIFIED"
                    | "REJECTED"
                )
              }
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="COMPLETION SUBMITTED">Completion Submitted</option>
              <option value="VERIFIED">Verified</option>
              <option value="REJECTED">Rejected</option>
            </select>
            <input
              type="date"
              aria-label="Filter by completion date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-1.5 text-xs"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Photo</th>
                <th className="py-3 px-4">Assignment</th>
                <th className="py-3 px-4">Worker &amp; Loom</th>
                <th className="py-3 px-4">Design &amp; Colours</th>
                <th className="py-3 px-4">Duration &amp; Time</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No completed saree submissions match your filters yet.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.assignmentId} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setInspectItem(item)}
                        className="relative h-12 w-12 rounded-xl overflow-hidden border border-gold-500/40 bg-ivory-200 flex items-center justify-center cursor-pointer"
                      >
                        {item.photoSignedUrl ? (
                          <Image
                            src={item.photoSignedUrl}
                            alt={item.assignmentCode}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <Camera className="h-4 w-4 text-charcoal-500" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-maroon-900">
                      {item.assignmentCode}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-maroon-900">
                        {item.workerName}
                      </p>
                      <p className="text-charcoal-500">
                        {item.workerCode} &bull; {item.loomNumber}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold text-charcoal-900">
                        {item.designName}
                      </p>
                      <p className="text-charcoal-500">{item.combinationName}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-semibold">
                        {formatDuration(item.productionDurationSeconds)}
                      </p>
                      <p className="text-charcoal-500">
                        {item.submittedAt
                          ? new Date(item.submittedAt).toLocaleString("en-IN")
                          : "—"}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.status} />
                      {item.rejectionReason ? (
                        <p className="text-[11px] text-red-700 mt-1 max-w-[180px] truncate">
                          {item.rejectionReason}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setInspectItem(item)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {item.status !== "VERIFIED" ? (
                          <Button
                            variant="success"
                            size="sm"
                            disabled={verifyingId === item.assignmentId}
                            onClick={() => handleVerify(item.assignmentId)}
                          >
                            Verify
                          </Button>
                        ) : null}
                        {item.status !== "REJECTED" ? (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setRejectItem(item)}
                          >
                            Reject
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Photo & Production Inspection Modal */}
      {inspectItem ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <div>
                <p className="text-[11px] font-mono text-gold-400">
                  {inspectItem.assignmentCode} &bull; {inspectItem.workerCode} (
                  {inspectItem.loomNumber})
                </p>
                <h2 className="font-display text-lg font-bold">
                  {inspectItem.designName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectItem(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="relative h-72 w-full rounded-xl overflow-hidden border border-gold-500/40 bg-ivory-200 flex items-center justify-center">
                {inspectItem.photoSignedUrl ? (
                  <Image
                    src={inspectItem.photoSignedUrl}
                    alt={inspectItem.assignmentCode}
                    fill
                    unoptimized
                    className="object-contain"
                  />
                ) : (
                  <p className="text-xs text-charcoal-500">
                    Completion photo unavailable.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-charcoal-700">
                <span>
                  Duration:{" "}
                  <strong>
                    {formatDuration(inspectItem.productionDurationSeconds)}
                  </strong>
                </span>
                <StatusBadge status={inspectItem.status} />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-ivory-300">
                {inspectItem.status !== "REJECTED" ? (
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setRejectItem(inspectItem);
                      setInspectItem(null);
                    }}
                  >
                    Reject with Reason
                  </Button>
                ) : null}
                {inspectItem.status !== "VERIFIED" ? (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={verifyingId === inspectItem.assignmentId}
                    onClick={() => handleVerify(inspectItem.assignmentId)}
                  >
                    Verify Completion
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Reason Modal */}
      {rejectItem ? (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <h2 className="font-display text-lg font-bold">
                Reject {rejectItem.assignmentCode}
              </h2>
              <button
                type="button"
                onClick={() => setRejectItem(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form action={rejectFormAction} className="p-5 space-y-4">
              <input
                type="hidden"
                name="assignmentId"
                value={rejectItem.assignmentId}
              />
              {rejectState.error ? (
                <p className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900">
                  {rejectState.error}
                </p>
              ) : null}
              <Textarea
                name="rejectionReason"
                label="Rejection Reason (Required)"
                placeholder="Explain quality or photo issue (e.g. border defect, unclear saree photo)..."
                required
              />
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => setRejectItem(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="danger" disabled={rejectPending}>
                  {rejectPending ? "Rejecting..." : "Confirm Rejection"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
