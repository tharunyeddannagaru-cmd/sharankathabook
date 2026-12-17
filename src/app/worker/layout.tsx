import { RealtimeRefresher } from "@/components/realtime/RealtimeRefresher";
import { WorkerShell } from "@/components/worker/WorkerShell";
import { requireWorkerSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function WorkerLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireWorkerSession();

  return (
    <WorkerShell
      workerName={session.profile?.fullName ?? "Worker Preview"}
      workerCode={session.worker?.workerCode ?? "W-01"}
      loomNumber={session.worker?.loomNumber ?? "Loom 01"}
      supabaseConfigured={session.configured}
    >
      {session.worker ? (
        <RealtimeRefresher
          channelName={`worker-live-${session.worker.id}`}
          tables={["assignments", "worker_assignment_queues", "notifications"]}
          workerId={session.worker.id}
        />
      ) : null}
      {children}
    </WorkerShell>
  );
}
