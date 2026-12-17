import { CompletionGalleryClient } from "@/components/admin/CompletionGalleryClient";
import { getCompletedSubmissionsData } from "@/lib/admin/completed";

export default async function AdminGalleryPage() {
  const data = await getCompletedSubmissionsData();

  return <CompletionGalleryClient data={data} />;
}
