"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface EngineActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function ensureAdminContext() {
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
  const adminClient = createAdminSupabaseClient();
  const serverClient = await createServerSupabaseClient();
  const db = adminClient ?? serverClient;
  if (!db) {
    return { ok: false as const, error: "Supabase client unavailable." };
  }
  return { ok: true as const, actorId: session.profile.id, db };
}

export async function toggleGlobalAutoAssignAction(
  enabled: boolean
): Promise<EngineActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const { data: settings } = await ctx.db
    .from("admin_settings")
    .select("id")
    .limit(1)
    .maybeSingle();

  if (!settings) {
    const { error: insertErr } = await ctx.db.from("admin_settings").insert({
      global_auto_assign_enabled: enabled,
      updated_by: ctx.actorId,
    });
    if (insertErr) return { ok: false, error: insertErr.message };
  } else {
    const { error: updateErr } = await ctx.db
      .from("admin_settings")
      .update({
        global_auto_assign_enabled: enabled,
        updated_by: ctx.actorId,
      })
      .eq("id", settings.id);
    if (updateErr) return { ok: false, error: updateErr.message };
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: enabled
      ? "GLOBAL_AUTO_ASSIGN_RESUMED"
      : "GLOBAL_AUTO_ASSIGN_PAUSED",
    entity_type: "admin_settings",
    entity_id: settings?.id ? String(settings.id) : null,
    metadata: { global_auto_assign_enabled: enabled },
  });

  revalidatePath("/admin/auto-assignment");
  revalidatePath("/admin/queues");
  revalidatePath("/admin");

  return {
    ok: true,
    message: enabled
      ? "Global Automatic Next-Saree Assignment resumed."
      : "Global Automatic Next-Saree Assignment paused.",
  };
}

export async function promoteNextQueuedForWorkerAction(
  workerId: string
): Promise<EngineActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = z.string().uuid().safeParse(workerId);
  if (!parsed.success) {
    return { ok: false, error: "Invalid worker ID." };
  }

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return {
      ok: false,
      error: "SUPABASE_SERVICE_ROLE_KEY required to invoke queue promotion RPC.",
    };
  }

  const { data, error } = await adminClient.rpc(
    "promote_next_queued_assignment",
    {
      p_worker_id: parsed.data,
      p_actor_id: ctx.actorId,
    }
  );

  if (error) {
    return { ok: false, error: error.message };
  }

  const result = (data ?? {}) as Record<string, unknown>;
  if (!result.ok) {
    return {
      ok: false,
      error: String(result.error ?? "Unable to promote next queued saree."),
    };
  }

  revalidatePath("/admin/auto-assignment");
  revalidatePath("/admin/queues");
  revalidatePath("/admin/assignments");
  revalidatePath("/admin");
  revalidatePath("/worker");

  return {
    ok: true,
    message: result.next_assignment_code
      ? `Activated next saree ${result.next_assignment_code}.`
      : "No queued saree available to promote.",
  };
}
