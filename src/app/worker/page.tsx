import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Hourglass,
  Layers,
  PauseCircle,
} from "lucide-react";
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

export default async function WorkerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ completed?: string; next?: string }>;
}) {
  const params = await searchParams;
  const session = await requireWorkerSession();
  const data = await getWorkerDashboardData(session.worker?.id ?? null);

  const workerName = session.profile?.fullName ?? "Worker 01";
  const loomNumber = session.worker?.loomNumber ?? "Loom 01";
  const isPaused = session.worker?.isQueuePaused ?? false;

  return (
    <div className="space-y-5">
      {params.completed ? (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs sm:text-sm text-emerald-900 flex items-start gap-2.5">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
          <div>
            <p className="font-bold">
              Saree {params.completed} submitted successfully!
            </p>
            <p className="text-emerald-800 mt-0.5">
              {params.next
                ? `Your next saree assignment (${params.next}) is now ACTIVE below.`
                : "No queued saree remaining right now. Admin has been notified."}
            </p>
          </div>
        </div>
      ) : null}

      {/* Greeting Banner */}
      <Card className="overflow-hidden">
        <div className="skb-royal-gradient px-5 py-4 text-ivory-50 flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-gold-400">
              {loomNumber} &bull; Personal Loom Dashboard
            </p>
            <h1 className="font-display text-xl font-bold text-gold-200 mt-0.5">
              Namaste, {workerName}
            </h1>
          </div>
          {isPaused ? (
            <StatusBadge status="PAUSED" />
          ) : (
            <StatusBadge status="ACTIVE" />
          )}
        </div>

        <CardContent className="p-4 grid grid-cols-2 gap-3 bg-ivory-50">
          <div className="rounded-xl border border-gold-500/35 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-charcoal-500">
              Queued Ahead
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-maroon-900 tabular-nums">
              {data.queuedCount}
            </p>
          </div>
          <div className="rounded-xl border border-gold-500/35 bg-white p-3">
            <p className="text-[11px] font-semibold uppercase text-charcoal-500">
              Completed Sarees
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-800 tabular-nums">
              {data.completedCount}
            </p>
          </div>
        </CardContent>
      </Card>

      {isPaused ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs sm:text-sm text-amber-900 flex items-start gap-2.5">
          <PauseCircle className="h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Your assignment queue is paused.</p>
            <p className="text-amber-800 mt-0.5">
              Automatic next-saree activation is paused by Admin until resumed.
            </p>
          </div>
        </div>
      ) : null}

      {/* Current Active Assignment or Waiting State */}
      {data.activeAssignment ? (
        <Card>
          <CardHeader>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-maroon-100 text-maroon-900">
                  {data.activeAssignment.assignmentCode}
                </span>
                <StatusBadge status={data.activeAssignment.status} />
              </div>
              <CardTitle>{data.activeAssignment.designName}</CardTitle>
              <CardDescription>
                {data.activeAssignment.colour.combinationName}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ColourSwatchStrip
              bodyName={data.activeAssignment.colour.bodyName}
              bodyHex={data.activeAssignment.colour.bodyHex}
              borderName={data.activeAssignment.colour.borderName}
              borderHex={data.activeAssignment.colour.borderHex}
              palluName={data.activeAssignment.colour.palluName}
              palluHex={data.activeAssignment.colour.palluHex}
              additionalThreads={data.activeAssignment.colour.additionalThreads}
              size="sm"
            />

            <div className="rounded-xl border border-ivory-300 bg-ivory-50 p-3.5 text-xs sm:text-sm text-charcoal-700">
              <p className="font-semibold text-maroon-900 mb-1">
                Weaving Instructions
              </p>
              <p className="line-clamp-3">
                {data.activeAssignment.weavingInstructions}
              </p>
            </div>

            <Link
              href={`/worker/assignments/${data.activeAssignment.id}`}
              className="block"
            >
              <Button variant="primary" size="xl" fullWidth>
                {data.activeAssignment.status === "IN PROGRESS"
                  ? "Upload Completion Photo & Submit DONE"
                  : "Open Assignment & Start Weaving"}
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 px-6 text-center space-y-3">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-gold-100 border border-gold-400 text-gold-700 flex items-center justify-center">
              <Hourglass className="h-7 w-7" />
            </div>
            <StatusBadge status="WAITING FOR NEXT SAREE" />
            <h2 className="font-display text-xl font-bold text-maroon-900">
              No Active Saree Assigned
            </h2>
            <p className="text-xs sm:text-sm text-charcoal-600 max-w-md mx-auto">
              As soon as Admin queues your next saree design, it will activate
              here automatically and notify you on WhatsApp.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2">
              <Link href="/worker/next">
                <Button variant="secondary" size="md">
                  <Layers className="h-4 w-4" />
                  Check Next Queue
                </Button>
              </Link>
              <Link href="/worker/history">
                <Button variant="ghost" size="md">
                  <CheckCircle2 className="h-4 w-4" />
                  View Completed History
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
