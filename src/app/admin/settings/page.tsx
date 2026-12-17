import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";
import { getAdminSettingsSnapshot } from "@/lib/admin/settings";

export default async function AdminSettingsPage() {
  const snapshot = await getAdminSettingsSnapshot();

  return <AdminSettingsClient snapshot={snapshot} />;
}
