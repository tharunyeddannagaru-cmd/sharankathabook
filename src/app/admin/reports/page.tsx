import { ProductionReportsClient } from "@/components/admin/ProductionReportsClient";
import { getProductionReportsBundle } from "@/lib/admin/reports";

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const bundle = await getProductionReportsBundle({
    fromDate: params.from || undefined,
    toDate: params.to || undefined,
  });

  return (
    <ProductionReportsClient
      bundle={bundle}
      initialFrom={params.from ?? ""}
      initialTo={params.to ?? ""}
    />
  );
}
