"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface VerificationActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const verifySchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
});

const rejectSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
  rejectionReason: z
    .string()
    .trim()
    .min(3, "Provide a clear rejection reason (min 3 characters).")
    .max(500),
});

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
    return { ok: false as const, error: "Database connection unavailable." };
  }
  return { ok: true as const, actorId: session.profile.id, db };
}

export async function verifyCompletionAction(
  assignmentId: string
): Promise<VerificationActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = verifySchema.safeParse({ assignmentId });
  if (!parsed.success) {
    return { ok: false, error: "Invalid assignment ID." };
  }

  const { data: existing } = await ctx.db
    .from("assignments")
    .select("id, assignment_code, worker_id, status")
    .eq("id", parsed.data.assignmentId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Submission not found." };
  }

  if (
    existing.status !== "COMPLETION SUBMITTED" &&
    existing.status !== "REJECTED"
  ) {
    return {
      ok: false,
      error: `Cannot verify from status ${existing.status}.`,
    };
  }

  const nowIso = new Date().toISOString();

  const { error: updateErr } = await ctx.db
    .from("assignments")
    .update({
      status: "VERIFIED",
      verified_at: nowIso,
      verified_by: ctx.actorId,
      rejection_reason: null,
    })
    .eq("id", existing.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  await ctx.db
    .from("production_history")
    .update({ verification_status: "VERIFIED" })
    .eq("assignment_id", existing.id);

  await ctx.db.from("production_logs").insert({
    assignment_id: existing.id,
    worker_id: existing.worker_id,
    from_status: existing.status,
    to_status: "VERIFIED",
    actor_id: ctx.actorId,
    notes: "Completion verified by Admin.",
  });

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "COMPLETION_VERIFIED",
    entity_type: "assignments",
    entity_id: String(existing.id),
    metadata: { assignment_code: existing.assignment_code },
  });

  revalidatePath("/admin/completed");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin/workers");
  revalidatePath("/worker/history");

  return {
    ok: true,
    message: `Assignment ${existing.assignment_code} marked VERIFIED.`,
  };
}

export async function rejectCompletionAction(
  _prev: VerificationActionResult,
  formData: FormData
): Promise<VerificationActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = rejectSchema.safeParse({
    assignmentId: formData.get("assignmentId"),
    rejectionReason: formData.get("rejectionReason"),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid rejection input.",
    };
  }

  const { assignmentId, rejectionReason } = parsed.data;

  const { data: existing } = await ctx.db
    .from("assignments")
    .select("id, assignment_code, worker_id, status")
    .eq("id", assignmentId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: "Submission not found." };
  }

  if (
    existing.status !== "COMPLETION SUBMITTED" &&
    existing.status !== "VERIFIED"
  ) {
    return {
      ok: false,
      error: `Cannot reject from status ${existing.status}.`,
    };
  }

  const nowIso = new Date().toISOString();

  const { error: updateErr } = await ctx.db
    .from("assignments")
    .update({
      status: "REJECTED",
      verified_at: nowIso,
      verified_by: ctx.actorId,
      rejection_reason: rejectionReason,
    })
    .eq("id", existing.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  await ctx.db
    .from("production_history")
    .update({ verification_status: "REJECTED" })
    .eq("assignment_id", existing.id);

  await ctx.db.from("production_logs").insert({
    assignment_id: existing.id,
    worker_id: existing.worker_id,
    from_status: existing.status,
    to_status: "REJECTED",
    actor_id: ctx.actorId,
    notes: `Rejected by Admin: ${rejectionReason}`,
  });

  const { data: workerRow } = await ctx.db
    .from("workers")
    .select("profile_id")
    .eq("id", existing.worker_id)
    .maybeSingle();

  if (workerRow?.profile_id) {
    await ctx.db.from("notifications").insert({
      recipient_profile_id: workerRow.profile_id,
      assignment_id: existing.id,
      type: "SUBMISSION_REJECTED",
      title: `Submission Rejected: ${existing.assignment_code}`,
      message: `Reason: ${rejectionReason}`,
    });
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "COMPLETION_REJECTED",
    entity_type: "assignments",
    entity_id: String(existing.id),
    metadata: {
      assignment_code: existing.assignment_code,
      reason: rejectionReason,
    },
  });

  revalidatePath("/admin/completed");
  revalidatePath("/admin/gallery");
  revalidatePath("/admin/workers");
  revalidatePath("/worker/history");

  return {
    ok: true,
    message: `Assignment ${existing.assignment_code} marked REJECTED.`,
  };
}
