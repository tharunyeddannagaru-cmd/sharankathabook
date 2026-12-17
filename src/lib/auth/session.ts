import { redirect } from "next/navigation";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import type { UserRole } from "@/types/domain";

export interface AuthenticatedProfile {
  id: string;
  email: string | null;
  username: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
}

export interface SessionContext {
  configured: boolean;
  profile: AuthenticatedProfile | null;
}

export async function getSessionContext(): Promise<SessionContext> {
  if (!isSupabaseServerConfigured()) {
    return { configured: false, profile: null };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { configured: false, profile: null };
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { configured: true, profile: null };
  }

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("id, role, full_name, username, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profileRow) {
    const metadataRole = user.app_metadata?.role ?? user.user_metadata?.role;
    const role: UserRole = metadataRole === "admin" ? "admin" : "worker";
    return {
      configured: true,
      profile: {
        id: user.id,
        email: user.email ?? null,
        username:
          typeof user.user_metadata?.username === "string"
            ? user.user_metadata.username
            : user.email ?? "user",
        fullName:
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : user.email ?? "User",
        role,
        isActive: true,
      },
    };
  }

  return {
    configured: true,
    profile: {
      id: profileRow.id as string,
      email: user.email ?? null,
      username: profileRow.username as string,
      fullName: profileRow.full_name as string,
      role: profileRow.role as UserRole,
      isActive: Boolean(profileRow.is_active),
    },
  };
}

export interface WorkerIdentity {
  id: string;
  workerCode: string;
  loomNumber: string;
  phoneE164: string | null;
  whatsappOptIn: boolean;
  isActive: boolean;
  isQueuePaused: boolean;
}

export interface WorkerSessionContext extends SessionContext {
  worker: WorkerIdentity | null;
}

export async function requireAdminSession(): Promise<SessionContext> {
  const ctx = await getSessionContext();

  if (!ctx.configured) {
    if (process.env.NODE_ENV === "production") {
      redirect("/login?error=supabase_unconfigured");
    }
    return ctx;
  }

  if (!ctx.profile) {
    redirect("/login?next=/admin");
  }

  if (!ctx.profile.isActive) {
    redirect("/login?error=account_inactive");
  }

  if (ctx.profile.role !== "admin") {
    redirect("/worker");
  }

  return ctx;
}

export async function requireWorkerSession(): Promise<WorkerSessionContext> {
  const ctx = await getSessionContext();

  if (!ctx.configured) {
    if (process.env.NODE_ENV === "production") {
      redirect("/login?error=supabase_unconfigured");
    }
    return { ...ctx, worker: null };
  }

  if (!ctx.profile) {
    redirect("/login?next=/worker");
  }

  if (!ctx.profile.isActive) {
    redirect("/login?error=account_inactive");
  }

  if (ctx.profile.role !== "worker") {
    redirect("/admin");
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { ...ctx, worker: null };
  }

  const { data: workerRow } = await supabase
    .from("workers")
    .select(
      "id, worker_code, loom_number, phone_e164, whatsapp_opt_in, is_active, is_queue_paused"
    )
    .eq("profile_id", ctx.profile.id)
    .maybeSingle();

  if (!workerRow) {
    return { ...ctx, worker: null };
  }

  if (!workerRow.is_active) {
    redirect("/login?error=account_inactive");
  }

  return {
    ...ctx,
    worker: {
      id: String(workerRow.id),
      workerCode: String(workerRow.worker_code),
      loomNumber: String(workerRow.loom_number),
      phoneE164: workerRow.phone_e164 ? String(workerRow.phone_e164) : null,
      whatsappOptIn: Boolean(workerRow.whatsapp_opt_in),
      isActive: Boolean(workerRow.is_active),
      isQueuePaused: Boolean(workerRow.is_queue_paused),
    },
  };
}
