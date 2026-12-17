import {
  AdminShell,
  type AdminNotificationPreview,
} from "@/components/admin/AdminShell";
import { RealtimeRefresher } from "@/components/realtime/RealtimeRefresher";
import { requireAdminSession } from "@/lib/auth/session";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminSession();

  let notifications: AdminNotificationPreview[] = [];

  if (session.configured && session.profile) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { data } = await supabase
        .from("notifications")
        .select("id, title, message, created_at, is_read")
        .eq("recipient_profile_id", session.profile.id)
        .order("created_at", { ascending: false })
        .limit(8);

      if (data) {
        notifications = data.map((row) => ({
          id: String(row.id),
          title: String(row.title),
          message: String(row.message),
          createdAt: String(row.created_at),
          isRead: Boolean(row.is_read),
        }));
      }
    }
  }

  return (
    <AdminShell
      adminName={session.profile?.fullName ?? "Administrator"}
      adminUsername={session.profile?.username ?? "admin"}
      supabaseConfigured={session.configured}
      notifications={notifications}
    >
      <RealtimeRefresher
        channelName="admin-live-production"
        tables={[
          "assignments",
          "worker_assignment_queues",
          "notifications",
          "workers",
        ]}
      />
      {children}
    </AdminShell>
  );
}
