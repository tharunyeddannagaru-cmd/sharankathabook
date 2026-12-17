"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth/session";
import {
  createWorkerSchema,
  resetWorkerPasswordSchema,
  toggleWorkerStatusSchema,
  updateWorkerSchema,
} from "@/lib/admin/workers-schema";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export interface WorkerActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

async function ensureAdminActor() {
  const session = await getSessionContext();
  if (!session.configured) {
    return {
      ok: false as const,
      error:
        "Supabase is not configured. Add credentials to .env.local in Phase 11.",
    };
  }
  if (!session.profile || session.profile.role !== "admin" || !session.profile.isActive) {
    return {
      ok: false as const,
      error: "Unauthorized: Admin privileges required.",
    };
  }
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return {
      ok: false as const,
      error:
        "SUPABASE_SERVICE_ROLE_KEY is required on the server to manage worker accounts.",
    };
  }
  return { ok: true as const, actorId: session.profile.id, adminClient };
}

export async function createWorkerAction(
  _prev: WorkerActionResult,
  formData: FormData
): Promise<WorkerActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = createWorkerSchema.safeParse({
    workerCode: formData.get("workerCode"),
    loomNumber: formData.get("loomNumber"),
    fullName: formData.get("fullName"),
    username: formData.get("username"),
    email: formData.get("email") || "",
    phoneE164: formData.get("phoneE164"),
    whatsappOptIn: formData.get("whatsappOptIn") === "on",
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid worker details.",
    };
  }

  const input = parsed.data;
  const authEmail =
    input.email && input.email.length > 0
      ? input.email.toLowerCase()
      : `${input.username}@workers.sharankathabook.local`;

  const { data: createdAuth, error: authError } =
    await auth.adminClient.auth.admin.createUser({
      email: authEmail,
      password: input.password,
      email_confirm: true,
      user_metadata: {
        username: input.username,
        full_name: input.fullName,
        role: "worker",
      },
      app_metadata: {
        role: "worker",
      },
    });

  if (authError || !createdAuth.user) {
    return {
      ok: false,
      error: authError?.message ?? "Could not create Supabase Auth worker account.",
    };
  }

  const userId = createdAuth.user.id;

  const { error: profileError } = await auth.adminClient.from("profiles").insert({
    id: userId,
    role: "worker",
    full_name: input.fullName,
    username: input.username,
    is_active: true,
  });

  if (profileError) {
    await auth.adminClient.auth.admin.deleteUser(userId);
    return {
      ok: false,
      error: `Profile creation failed: ${profileError.message}`,
    };
  }

  const { data: workerRow, error: workerError } = await auth.adminClient
    .from("workers")
    .insert({
      profile_id: userId,
      worker_code: input.workerCode,
      loom_number: input.loomNumber,
      phone_e164: input.phoneE164,
      whatsapp_opt_in: input.whatsappOptIn,
      whatsapp_opt_in_at: input.whatsappOptIn ? new Date().toISOString() : null,
      is_active: true,
      is_queue_paused: false,
    })
    .select("id")
    .single();

  if (workerError || !workerRow) {
    await auth.adminClient.from("profiles").delete().eq("id", userId);
    await auth.adminClient.auth.admin.deleteUser(userId);
    return {
      ok: false,
      error: `Worker creation failed: ${workerError?.message ?? "unknown error"}`,
    };
  }

  await auth.adminClient.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_role: "admin",
    action: "WORKER_CREATED",
    entity_type: "workers",
    entity_id: String(workerRow.id),
    metadata: {
      worker_code: input.workerCode,
      loom_number: input.loomNumber,
      username: input.username,
    },
  });

  revalidatePath("/admin/workers");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `${input.fullName} (${input.workerCode} – ${input.loomNumber}) created.`,
  };
}

export async function updateWorkerAction(
  _prev: WorkerActionResult,
  formData: FormData
): Promise<WorkerActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = updateWorkerSchema.safeParse({
    workerId: formData.get("workerId"),
    fullName: formData.get("fullName"),
    loomNumber: formData.get("loomNumber"),
    phoneE164: formData.get("phoneE164"),
    whatsappOptIn: formData.get("whatsappOptIn") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid worker update payload.",
    };
  }

  const input = parsed.data;

  const { data: existingWorker, error: lookupError } = await auth.adminClient
    .from("workers")
    .select("id, profile_id")
    .eq("id", input.workerId)
    .maybeSingle();

  if (lookupError || !existingWorker) {
    return { ok: false, error: "Worker record not found." };
  }

  const { error: profileUpdateError } = await auth.adminClient
    .from("profiles")
    .update({ full_name: input.fullName })
    .eq("id", existingWorker.profile_id);

  if (profileUpdateError) {
    return {
      ok: false,
      error: `Failed to update profile name: ${profileUpdateError.message}`,
    };
  }

  const { error: workerUpdateError } = await auth.adminClient
    .from("workers")
    .update({
      loom_number: input.loomNumber,
      phone_e164: input.phoneE164,
      whatsapp_opt_in: input.whatsappOptIn,
      whatsapp_opt_in_at: input.whatsappOptIn ? new Date().toISOString() : null,
    })
    .eq("id", input.workerId);

  if (workerUpdateError) {
    return {
      ok: false,
      error: `Failed to update worker record: ${workerUpdateError.message}`,
    };
  }

  await auth.adminClient.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_role: "admin",
    action: "WORKER_UPDATED",
    entity_type: "workers",
    entity_id: input.workerId,
    metadata: {
      full_name: input.fullName,
      loom_number: input.loomNumber,
      whatsapp_opt_in: input.whatsappOptIn,
    },
  });

  revalidatePath("/admin/workers");
  revalidatePath(`/admin/workers/${input.workerId}`);
  revalidatePath("/admin");

  return {
    ok: true,
    message: "Worker profile updated without affecting historical records.",
  };
}

export async function toggleWorkerStatusAction(
  workerId: string,
  nextActive: boolean
): Promise<WorkerActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = toggleWorkerStatusSchema.safeParse({
    workerId,
    isActive: nextActive,
  });

  if (!parsed.success) {
    return { ok: false, error: "Invalid worker status request." };
  }

  const { data: existingWorker } = await auth.adminClient
    .from("workers")
    .select("id, profile_id")
    .eq("id", workerId)
    .maybeSingle();

  if (!existingWorker) {
    return { ok: false, error: "Worker record not found." };
  }

  await auth.adminClient
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", existingWorker.profile_id);

  const { error: workerErr } = await auth.adminClient
    .from("workers")
    .update({ is_active: nextActive })
    .eq("id", workerId);

  if (workerErr) {
    return { ok: false, error: workerErr.message };
  }

  await auth.adminClient.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_role: "admin",
    action: nextActive ? "WORKER_ACTIVATED" : "WORKER_DEACTIVATED",
    entity_type: "workers",
    entity_id: workerId,
    metadata: { is_active: nextActive },
  });

  revalidatePath("/admin/workers");
  revalidatePath(`/admin/workers/${workerId}`);
  revalidatePath("/admin");

  return {
    ok: true,
    message: nextActive ? "Worker activated." : "Worker deactivated.",
  };
}

export async function resetWorkerPasswordAction(
  _prev: WorkerActionResult,
  formData: FormData
): Promise<WorkerActionResult> {
  const auth = await ensureAdminActor();
  if (!auth.ok) return { ok: false, error: auth.error };

  const parsed = resetWorkerPasswordSchema.safeParse({
    workerId: formData.get("workerId"),
    newPassword: formData.get("newPassword"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid password.",
    };
  }

  const { data: existingWorker } = await auth.adminClient
    .from("workers")
    .select("id, profile_id")
    .eq("id", parsed.data.workerId)
    .maybeSingle();

  if (!existingWorker) {
    return { ok: false, error: "Worker record not found." };
  }

  const { error: resetError } =
    await auth.adminClient.auth.admin.updateUserById(
      String(existingWorker.profile_id),
      { password: parsed.data.newPassword }
    );

  if (resetError) {
    return { ok: false, error: resetError.message };
  }

  await auth.adminClient.from("audit_logs").insert({
    actor_id: auth.actorId,
    actor_role: "admin",
    action: "WORKER_PASSWORD_RESET",
    entity_type: "workers",
    entity_id: parsed.data.workerId,
    metadata: {},
  });

  return {
    ok: true,
    message: "Worker password has been reset securely.",
  };
}
