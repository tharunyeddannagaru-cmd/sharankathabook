import { WhatsappConsoleClient } from "@/components/admin/WhatsappConsoleClient";
import { getAdminWhatsappData } from "@/lib/admin/whatsapp";

export default async function AdminWhatsappPage() {
  const data = await getAdminWhatsappData();

  return <WhatsappConsoleClient data={data} />;
}
