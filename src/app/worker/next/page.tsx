import Link from "next/link";
import { ArrowLeft, Hourglass, Layers } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { ColourSwatchStrip } from "@/components/ui/ColourSwatch";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireWorkerSession } from "@/lib/auth/session";
import { getWorkerDashboardData } from "@/lib/worker/dashboard";

export default async function WorkerNextPage() {
  const session = await requireWorkerSession();
  const data = await getWorkerDashboardData(session.worker?.id ?? null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gold-700">
            Independent Loom Queue
          </p>
          <h1 className="font-display text-2xl font-bold text-maroon-900">
            Next Saree Assignment
          </h1>
        </div>
        <Link href="/worker">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Current
          </Button>
        </Link>
      </div>

      {data.nextQueuedAssignment ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-ivory-200 text-maroon-900">
                  {data.nextQueuedAssignment.assignmentCode}
                </span>
                <StatusBadge status="QUEUED" />
              </div>
              <CardTitle>{data.nextQueuedAssignment.designName}</CardTitle>
              <CardDescription>
                Queue Position #{data.nextQueuedAssignment.queueSequence} &bull;{" "}
                {data.nextQueuedAssignment.colourName}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ColourSwatchStrip
              bodyName={data.nextQueuedAssignment.bodyName}
              bodyHex={data.nextQueuedAssignment.bodyHex}
              borderName={data.nextQueuedAssignment.borderName}
              borderHex={data.nextQueuedAssignment.borderHex}
              palluName={data.nextQueuedAssignment.palluName}
              palluHex={data.nextQueuedAssignment.palluHex}
              size="sm"
            />
            <div className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3.5 text-xs sm:text-sm text-charcoal-700">
              <p className="font-semibold text-maroon-900 mb-1">
                Auto-Activation Rule
              </p>
              <p>
                This saree will become <strong>ACTIVE</strong> automatically as
                soon as you upload a completion photo and submit{" "}
                <strong>DONE</strong> for your current saree.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 px-6 text-center space-y-3">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-gold-100 border border-gold-400 text-gold-700 flex items-center justify-center">
              {data.queuedCount === 0 ? (
                <Hourglass className="h-6 w-6" />
              ) : (
                <Layers className="h-6 w-6" />
              )}
            </div>
            <StatusBadge status="WAITING FOR NEXT SAREE" />
            <h2 className="font-display text-lg font-bold text-maroon-900">
              Your Next Queue Is Empty
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 max-w-md mx-auto">
              Admin has been notified whenever your queue empties. Once Admin
              adds new sarees, they will appear here automatically.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
