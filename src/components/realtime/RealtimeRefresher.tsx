"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface RealtimeRefresherProps {
  channelName: string;
  tables: Array<"assignments" | "worker_assignment_queues" | "notifications" | "workers">;
  workerId?: string;
}

/**
 * Subscribes to Supabase Realtime postgres_changes and refreshes the active
 * Server Component route when production state changes.
 */
export function RealtimeRefresher({
  channelName,
  tables,
  workerId,
}: RealtimeRefresherProps) {
  const router = useRouter();
  const tableKey = tables.join(",");

  React.useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    if (!supabase) return;

    const channel = supabase.channel(channelName);
    const tableList = tableKey.split(",") as RealtimeRefresherProps["tables"];

    for (const table of tableList) {
      const filter =
        workerId && table !== "notifications"
          ? `worker_id=eq.${workerId}`
          : undefined;

      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          ...(filter ? { filter } : {}),
        },
        () => {
          router.refresh();
        }
      );
    }

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [channelName, router, tableKey, workerId]);

  return null;
}
