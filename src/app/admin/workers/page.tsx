import { WorkersManagerClient } from "@/components/admin/WorkersManagerClient";
import { getAdminWorkersDirectory } from "@/lib/admin/workers";

export default async function AdminWorkersPage() {
  const directory = await getAdminWorkersDirectory();

  return <WorkersManagerClient data={directory} />;
}
