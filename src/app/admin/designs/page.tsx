import { DesignsLibraryClient } from "@/components/admin/DesignsLibraryClient";
import { getAdminDesigns } from "@/lib/admin/designs";

export default async function AdminDesignsPage() {
  const data = await getAdminDesigns();

  return <DesignsLibraryClient data={data} />;
}
