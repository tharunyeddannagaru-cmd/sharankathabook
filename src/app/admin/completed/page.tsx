import { CompletedSareesClient } from "@/components/admin/CompletedSareesClient";
import { getCompletedSubmissionsData } from "@/lib/admin/completed";

export default async function AdminCompletedPage() {
  const data = await getCompletedSubmissionsData();

  return <CompletedSareesClient data={data} />;
}
