import { DashboardOverviewClient } from "@/components/admin/DashboardOverviewClient";
import { getAdminDashboardOverview } from "@/lib/admin/dashboard";

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const overview = await getAdminDashboardOverview();

  return (
    <DashboardOverviewClient
      data={overview}
      initialQuery={params.q ?? ""}
    />
  );
}
