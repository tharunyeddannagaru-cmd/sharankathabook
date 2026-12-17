import { ProductionTrackingClient } from "@/components/admin/ProductionTrackingClient";
import { getProductionReportsBundle } from "@/lib/admin/reports";

export default async function AdminTrackingPage() {
  const bundle = await getProductionReportsBundle();

  return <ProductionTrackingClient bundle={bundle} />;
}
