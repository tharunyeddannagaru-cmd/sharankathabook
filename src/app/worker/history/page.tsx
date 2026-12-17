import Link from "next/link";
import { ArrowLeft, Camera, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireWorkerSession } from "@/lib/auth/session";
import { getWorkerDashboardData } from "@/lib/worker/dashboard";

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

export default async function WorkerHistoryPage() {
  const session = await requireWorkerSession();
  const data = await getWorkerDashboardData(session.worker?.id ?? null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">
            Personal Production Records
          </p>
          <h1 className="font-display text-2xl font-bold text-maroon-900">
            Previous Production History
          </h1>
        </div>
        <Link href="/worker">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Current
          </Button>
        </Link>
      </div>

      {data.recentHistory.length === 0 ? (
        <Card>
          <CardContent className="py-10 px-6 text-center space-y-2">
            <CheckCircle2 className="h-10 w-10 text-gold-600 mx-auto" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              No Completed Sarees Yet
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600">
              Every saree you complete and submit with a photograph is saved
              here permanently for your loom.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.recentHistory.map((item) => (
            <Card key={item.id}>
              <CardHeader className="py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-maroon-900">
                      {item.assignmentCode}
                    </span>
                    <StatusBadge status={item.verificationStatus} />
                  </div>
                  <CardTitle className="text-base mt-1">
                    {item.designName}
                  </CardTitle>
                  <CardDescription>{item.combinationSummary}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="py-3 px-5 bg-ivory-50 rounded-b-2xl flex flex-wrap items-center justify-between gap-3 text-xs text-charcoal-600">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-gold-700" />
                  Duration: <strong>{formatDuration(item.durationSeconds)}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="h-3.5 w-3.5 text-emerald-700" />
                  {item.completionPhotoPath ? "Photo Attached" : "No Photo"}
                </span>
                <span>
                  {new Date(item.completedAt).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
