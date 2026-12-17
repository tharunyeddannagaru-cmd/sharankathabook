"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  dispatchNotificationLogById,
  dispatchPendingAndRetryableNotifications,
} from "@/lib/whatsapp/retry";

export interface WhatsappActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function ensureAdminActor() {
  const session = await getSessionContext();
  if (!session.configured) {
    return {
      ok: false as const,
      error: "Supabase is not configured yet (Phase 11).",
    };
  }
  if (
    !session.profile ||
    session.profile.role !== "admin" ||
    !session.profile.isActive
  ) {
    return {
      ok: false as const,
      error: "Unauthorized: Admin privileges required.",
    };
  }
  return { ok: true as const, actorId: session.profile.id };
}

export async function retrySingleWhatsappAction(
  logId: string
): Promise<WhatsappActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = z.string().uuid().safeParse(logId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid notification log ID." };
  }

  const res = await dispatchNotificationLogById(parsed.data);
  revalidatePath("/admin/whatsapp");

  if (!res.ok) {
    return { ok: false, error: res.error ?? "Retry failed." };
  }
  return { ok: true, message: "WhatsApp notification sent." };
}

export async function retryAllWhatsappAction(): Promise<WhatsappActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const summary = await dispatchPendingAndRetryableNotifications();
  revalidatePath("/admin/whatsapp");

  return {
    ok: true,
    message: `Processed ${summary.processed} message(s): ${summary.sent} sent, ${summary.failed} failed.`,
  };
}

export async function toggleWorkerWhatsappOptInAction(
  workerId: string,
  optIn: boolean
): Promise<WhatsappActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = z.string().uuid().safeParse(workerId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid worker ID." };
  }

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY not configured." };
  }

  const { error } = await adminClient
    .from("workers")
    .update({
      whatsapp_opt_in: optIn,
      whatsapp_opt_in_at: optIn ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data);

  if (error) {
    return { ok: false, error: error.message };
  }

  await adminClient.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_role: "admin",
    action: optIn ? "WORKER_WHATSAPP_OPT_IN" : "WORKER_WHATSAPP_OPT_OUT",
    entity_type: "workers",
    entity_id: parsed.data,
    metadata: { whatsapp_opt_in: optIn },
  });

  revalidatePath("/admin/whatsapp");
  revalidatePath("/admin/workers");

  return {
    ok: true,
    message: optIn
      ? "Worker opted in to WhatsApp notifications."
      : "Worker opted out of WhatsApp notifications.",
  };
}
