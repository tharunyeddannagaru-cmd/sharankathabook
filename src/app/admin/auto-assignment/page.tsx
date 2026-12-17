import { AutoAssignmentClient } from "@/components/admin/AutoAssignmentClient";
import { getAutoAssignmentControlData } from "@/lib/admin/auto-assignment";

export default async function AdminAutoAssignmentPage() {
  const data = await getAutoAssignmentControlData();

  return <AutoAssignmentClient data={data} />;
}
