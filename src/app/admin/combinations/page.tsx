import { CombinationsLibraryClient } from "@/components/admin/CombinationsLibraryClient";
import { getAdminCombinations } from "@/lib/admin/combinations";

export default async function AdminCombinationsPage() {
  const data = await getAdminCombinations();

  return <CombinationsLibraryClient data={data} />;
}
