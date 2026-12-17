import { AssignmentsManagerClient } from "@/components/admin/AssignmentsManagerClient";
import { getAdminAssignmentsData } from "@/lib/admin/assignments";

export default async function AdminAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    workerId?: string;
    designId?: string;
    combinationId?: string;
  }>;
}) {
  const params = await searchParams;
  const data = await getAdminAssignmentsData();

  return (
    <AssignmentsManagerClient
      data={data}
      initialWorkerId={params.workerId}
      initialDesignId={params.designId}
      initialCombinationId={params.combinationId}
    />
  );
}
