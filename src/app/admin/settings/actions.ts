"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface SettingsActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const updateSettingsSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  globalAutoAssignEnabled: z.boolean(),
  whatsappEnabled: z.boolean(),
  maxWhatsappRetries: z.coerce.number().int().min(0).max(10),
  requirePhotoBeforeDone: z.boolean(),
});

export async function updateAdminSettingsAction(
  _prev: SettingsActionResult,
  formData: FormData
): Promise<SettingsActionResult> {
  const session = await getSessionContext();
  if (!session.configured) {
    return {
      ok: false,
      error: "Supabase is not configured yet (Phase 11).",
    };
  }
  if (
    !session.profile ||
    session.profile.role !== "admin" ||
    !session.profile.isActive
  ) {
    return { ok: false, error: "Unauthorized: Admin privileges required." };
  }

  const parsed = updateSettingsSchema.safeParse({
    id: formData.get("id") || "",
    globalAutoAssignEnabled: formData.get("globalAutoAssignEnabled") === "on",
    whatsappEnabled: formData.get("whatsappEnabled") === "on",
    maxWhatsappRetries: formData.get("maxWhatsappRetries"),
    requirePhotoBeforeDone: formData.get("requirePhotoBeforeDone") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings values.",
    };
  }

  const adminClient = createAdminSupabaseClient();
  const serverClient = await createServerSupabaseClient();
  const db = adminClient ?? serverClient;
  if (!db) {
    return { ok: false, error: "Database connection unavailable." };
  }

  const input = parsed.data;
  const payload = {
    global_auto_assign_enabled: input.globalAutoAssignEnabled,
    whatsapp_enabled: input.whatsappEnabled,
    max_whatsapp_retries: input.maxWhatsappRetries,
    require_photo_before_done: input.requirePhotoBeforeDone,
    updated_by: session.profile.id,
  };

  if (input.id) {
    const { error } = await db
      .from("admin_settings")
      .update(payload)
      .eq("id", input.id);
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await db.from("admin_settings").insert(payload);
    if (error) return { ok: false, error: error.message };
  }

  await db.from("audit_logs").insert({
    actor_id: session.profile.id,
    actor_role: "admin",
    action: "ADMIN_SETTINGS_UPDATED",
    entity_type: "admin_settings",
    entity_id: input.id || null,
    metadata: payload,
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin/auto-assignment");
  revalidatePath("/admin/queues");

  return { ok: true, message: "Application settings saved." };
}
