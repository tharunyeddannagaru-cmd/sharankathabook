"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export interface LoginActionState {
  error?: string;
}

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username or email."),
  password: z.string().min(6, "Password must be at least 6 characters."),
  nextPath: z.string().optional(),
});

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  if (!isSupabaseServerConfigured()) {
    return {
      error:
        "Supabase environment variables are not configured yet. Configure .env.local in Phase 11 before signing in.",
    };
  }

  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
    nextPath: formData.get("nextPath") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid login input." };
  }

  const { identifier, password, nextPath } = parsed.data;
  let emailToUse = identifier;

  if (!identifier.includes("@")) {
    const adminClient = createAdminSupabaseClient();
    if (!adminClient) {
      return {
        error:
          "Username lookup requires SUPABASE_SERVICE_ROLE_KEY on the server, or sign in using your email address.",
      };
    }

    const { data: profile } = await adminClient
      .from("profiles")
      .select("id, is_active")
      .eq("username", identifier.toLowerCase())
      .maybeSingle();

    if (!profile) {
      return { error: "Invalid username or password." };
    }

    if (!profile.is_active) {
      return { error: "This account is inactive. Contact the Admin." };
    }

    const { data: authUser, error: userLookupError } =
      await adminClient.auth.admin.getUserById(profile.id as string);

    if (userLookupError || !authUser.user?.email) {
      return { error: "Unable to resolve user email for this account." };
    }

    emailToUse = authUser.user.email;
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { error: "Supabase client could not be initialized." };
  }

  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: emailToUse,
      password,
    });

  if (signInError || !signInData.user) {
    return { error: "Invalid credentials. Please verify and try again." };
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", signInData.user.id)
    .maybeSingle();

  if (profileRow && !profileRow.is_active) {
    await supabase.auth.signOut();
    return { error: "This account is deactivated. Contact the Admin." };
  }

  const role =
    (profileRow?.role as string | undefined) ??
    (signInData.user.app_metadata?.role as string | undefined) ??
    "worker";

  if (role === "admin") {
    const safeNext =
      nextPath && nextPath.startsWith("/admin") ? nextPath : "/admin";
    redirect(safeNext);
  }

  const safeWorkerNext =
    nextPath && nextPath.startsWith("/worker") ? nextPath : "/worker";
  redirect(safeWorkerNext);
}

export async function logoutAction(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  redirect("/login");
}
