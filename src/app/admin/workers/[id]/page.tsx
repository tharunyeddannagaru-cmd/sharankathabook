import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Camera, Clock, Phone, Shield } from "lucide-react";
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
import { getAdminWorkerDetail } from "@/lib/admin/workers";

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export default async function AdminWorkerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getAdminWorkerDetail(id);

  if (!detail.worker) {
    notFound();
  }

  const w = detail.worker;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <Link href="/admin/workers" className="inline-block mb-2">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Back to Workers
            </Button>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-maroon-900">
              {w.fullName}
            </h1>
            <StatusBadge status={w.isActive ? "ACTIVE" : "INACTIVE"} />
            {w.isQueuePaused ? <StatusBadge status="PAUSED" /> : null}
          </div>
          <p className="text-xs sm:text-sm text-charcoal-500 mt-1">
            {w.workerCode} &bull; {w.loomNumber} &bull; @{w.username}
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Completed Sarees"
          value={w.completedCount}
          tone="emerald"
        />
        <StatCard
          label="Pending Queued"
          value={w.pendingCount}
          tone="gold"
        />
        <StatCard
          label="WhatsApp Phone"
          value={w.phoneE164 ?? "—"}
          hint={w.whatsappOptIn ? "Opt-in Active" : "Not Opted In"}
          icon={Phone}
          tone="maroon"
        />
        <StatCard
          label="Current Status"
          value={w.currentAssignmentCode ?? "Idle"}
          hint={w.currentAssignmentStatus}
          icon={Shield}
          tone="amber"
        />
      </section>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Permanent Production History</CardTitle>
            <CardDescription>
              Historical records are permanently preserved even when worker
              profile details are updated.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-ivory-300 bg-ivory-50 text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">
                <th className="py-3 px-4">Assignment</th>
                <th className="py-3 px-4">Design &amp; Colours</th>
                <th className="py-3 px-4">Duration</th>
                <th className="py-3 px-4">Photo</th>
                <th className="py-3 px-4">Verification</th>
                <th className="py-3 px-4">Completed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-200">
              {detail.history.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-4 text-center text-xs sm:text-sm text-charcoal-500"
                  >
                    No completed saree history recorded for this worker yet.
                  </td>
                </tr>
              ) : (
                detail.history.map((item) => (
                  <tr key={item.id} className="hover:bg-ivory-50/70">
                    <td className="py-3 px-4 font-mono text-xs font-bold text-maroon-900">
                      {item.assignmentCode}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-charcoal-900">
                        {item.designName}
                      </p>
                      <p className="text-xs text-charcoal-500">
                        {item.combinationSummary}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-gold-700" />
                        {formatDuration(item.durationSeconds)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span className="inline-flex items-center gap-1 text-emerald-800">
                        <Camera className="h-3.5 w-3.5" />
                        {item.completionPhotoPath ? "Attached" : "Missing"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={item.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-xs text-charcoal-600">
                      {new Date(item.completedAt).toLocaleString("en-IN")}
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
