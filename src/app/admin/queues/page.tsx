import { WorkerQueuesClient } from "@/components/admin/WorkerQueuesClient";
import { getAdminAssignmentsData } from "@/lib/admin/assignments";

export default async function AdminQueuesPage() {
  const data = await getAdminAssignmentsData();

  return <WorkerQueuesClient data={data} />;
}
