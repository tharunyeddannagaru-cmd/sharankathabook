"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Search,
  X,
} from "lucide-react";
import {
  verifyCompletionAction,
  type VerificationActionResult,
} from "@/app/admin/completed/actions";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type {
  CompletedSubmissionRecord,
  CompletedSubmissionsData,
} from "@/lib/admin/completed";

export function CompletionGalleryClient({
  data,
}: {
  data: CompletedSubmissionsData;
}) {
  const [search, setSearch] = React.useState("");
  const [workerFilter, setWorkerFilter] = React.useState("ALL");
  const [dateFilter, setDateFilter] = React.useState("");
  const [zoomItem, setZoomItem] =
    React.useState<CompletedSubmissionRecord | null>(null);
  const [feedback, setFeedback] =
    React.useState<VerificationActionResult | null>(null);
  const [verifyingId, setVerifyingId] = React.useState<string | null>(null);

  const photosOnly = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.submissions.filter((item) => {
      if (!item.photoPath) return false;
      if (workerFilter !== "ALL" && item.workerId !== workerFilter) return false;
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
        item.designName.toLowerCase().includes(q)
      );
    });
  }, [data.submissions, dateFilter, search, workerFilter]);

  async function handleQuickVerify(assignmentId: string) {
    setFeedback(null);
    setVerifyingId(assignmentId);
    try {
      const res = await verifyCompletionAction(assignmentId);
      setFeedback(res);
      if (res.ok) setZoomItem(null);
    } finally {
      setVerifyingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-700">
            Visual Proof Archive
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
            Completion Photo Gallery
          </h1>
        </div>
        <Link href="/admin/completed">
          <Button variant="secondary" size="md">
            <ClipboardList className="h-4 w-4" />
            Verification Table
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

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="h-4 w-4 text-gold-700 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by assignment or worker..."
            className="w-full rounded-xl border border-gold-500/45 bg-white pl-9 pr-3 py-2 text-xs sm:text-sm"
          />
        </div>
        <select
          aria-label="Filter gallery by worker"
          value={workerFilter}
          onChange={(e) => setWorkerFilter(e.target.value)}
          className="rounded-xl border border-gold-500/45 bg-white px-3 py-2 text-xs sm:text-sm"
        >
          <option value="ALL">All 11 Workers</option>
          {data.workers.map((w) => (
            <option key={w.id} value={w.id}>
              {w.workerCode} – {w.workerName}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Filter gallery by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-gold-500/45 bg-white px-3 py-2 text-xs sm:text-sm"
        />
      </div>

      {photosOnly.length === 0 ? (
        <Card>
          <CardContent className="py-12 px-6 text-center space-y-2">
            <Camera className="h-10 w-10 text-gold-600 mx-auto" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              No Completion Photographs Found
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600">
              Worker-uploaded saree completion photos stored in Supabase Storage
              will appear here with filters by worker, assignment, and date.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {photosOnly.map((item) => (
            <Card key={item.assignmentId} className="overflow-hidden flex flex-col">
              <button
                type="button"
                onClick={() => setZoomItem(item)}
                className="relative h-56 w-full bg-ivory-200 border-b border-gold-500/30 cursor-pointer"
              >
                {item.photoSignedUrl ? (
                  <Image
                    src={item.photoSignedUrl}
                    alt={item.assignmentCode}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : null}
              </button>
              <CardHeader className="py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-maroon-900">
                      {item.assignmentCode}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <CardTitle className="text-base mt-1 truncate">
                    {item.designName}
                  </CardTitle>
                  <CardDescription>
                    {item.workerName} ({item.loomNumber})
                  </CardDescription>
                </div>
              </CardHeader>
              <CardFooter className="text-xs text-charcoal-500">
                <span>
                  {item.submittedAt
                    ? new Date(item.submittedAt).toLocaleDateString("en-IN")
                    : "—"}
                </span>
                {item.status !== "VERIFIED" ? (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={verifyingId === item.assignmentId}
                    onClick={() => handleQuickVerify(item.assignmentId)}
                  >
                    Verify
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {zoomItem ? (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white border border-gold-500/50 shadow-xl overflow-hidden">
            <div className="skb-royal-gradient px-5 py-4 flex items-center justify-between text-gold-200">
              <div>
                <p className="text-xs font-mono text-gold-400">
                  {zoomItem.assignmentCode} &bull; {zoomItem.workerName}
                </p>
                <h2 className="font-display text-lg font-bold">
                  {zoomItem.designName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setZoomItem(null)}
                className="p-1 rounded-lg hover:bg-maroon-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="relative h-96 w-full rounded-xl overflow-hidden bg-ivory-200">
                {zoomItem.photoSignedUrl ? (
                  <Image
                    src={zoomItem.photoSignedUrl}
                    alt={zoomItem.assignmentCode}
                    fill
                    unoptimized
                    className="object-contain"
                  />
                ) : null}
              </div>
              <div className="flex items-center justify-between">
                <StatusBadge status={zoomItem.status} />
                {zoomItem.status !== "VERIFIED" ? (
                  <Button
                    variant="success"
                    size="sm"
                    disabled={verifyingId === zoomItem.assignmentId}
                    onClick={() => handleQuickVerify(zoomItem.assignmentId)}
                  >
                    Verify Completion
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
