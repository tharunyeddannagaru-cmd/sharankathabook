import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AssignmentWorkspace } from "@/components/worker/AssignmentWorkspace";
import { requireWorkerSession } from "@/lib/auth/session";
import { getWorkerAssignmentById } from "@/lib/worker/dashboard";

export default async function WorkerAssignmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireWorkerSession();
  const assignment = await getWorkerAssignmentById(
    session.worker?.id ?? null,
    id
  );

  if (!assignment) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <Link href="/worker" className="inline-block">
        <Button variant="secondary" size="sm">
          <ArrowLeft className="h-4 w-4" />
          Back to Current Dashboard
        </Button>
      </Link>

      <AssignmentWorkspace
        assignment={assignment}
        supabaseConfigured={session.configured}
      />
    </div>
  );
}
