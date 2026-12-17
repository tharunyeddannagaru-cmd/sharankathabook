"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth/session";
import {
  designBaseSchema,
  updateDesignSchema,
} from "@/lib/admin/designs-schema";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface DesignActionResult {
  ok: boolean;
  error?: string;
  message?: string;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

async function ensureAdminContext() {
  const session = await getSessionContext();
  if (!session.configured) {
    return {
      ok: false as const,
      error:
        "Supabase is not configured. Configure .env.local in Phase 11 before saving designs.",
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

async function uploadDesignImages(
  db: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  designId: string,
  files: File[]
): Promise<{ uploadedCount: number; warning?: string }> {
  const validFiles = files.filter((f) => f && f.size > 0);
  if (validFiles.length === 0) return { uploadedCount: 0 };

  let uploadedCount = 0;

  for (let i = 0; i < validFiles.length; i++) {
    const file = validFiles[i];
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return {
        uploadedCount,
        warning: `Skipped "${file.name}": only JPG, PNG, WEBP, or GIF images are allowed.`,
      };
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return {
        uploadedCount,
        warning: `Skipped "${file.name}": exceeds 10 MB limit.`,
      };
    }

    const safeExt = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const storagePath = `designs/${designId}/${Date.now()}-${i}.${safeExt}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await db.storage
      .from("reference-images")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadErr) {
      return {
        uploadedCount,
        warning: `Photo upload failed (${uploadErr.message}). Ensure "reference-images" bucket exists (Phase 11).`,
      };
    }

    const { error: rowErr } = await db.from("saree_reference_images").insert({
      design_id: designId,
      storage_path: storagePath,
      caption: file.name,
      sort_order: i + 1,
    });

    if (!rowErr) {
      uploadedCount++;
    }
  }

  return { uploadedCount };
}

export async function createDesignAction(
  _prev: DesignActionResult,
  formData: FormData
): Promise<DesignActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = designBaseSchema.safeParse({
    designCode: formData.get("designCode"),
    sareeName: formData.get("sareeName"),
    defaultCombinationId: formData.get("defaultCombinationId") || "",
    borderDesign: formData.get("borderDesign") || undefined,
    palluDesign: formData.get("palluDesign") || undefined,
    threadDetails: formData.get("threadDetails") || undefined,
    weavingInstructions: formData.get("weavingInstructions"),
    productionNotes: formData.get("productionNotes") || undefined,
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid design input.",
    };
  }

  const input = parsed.data;

  const { data: inserted, error: insertErr } = await ctx.db
    .from("saree_designs")
    .insert({
      design_code: input.designCode,
      saree_name: input.sareeName,
      default_combination_id: input.defaultCombinationId || null,
      border_design: input.borderDesign ?? null,
      pallu_design: input.palluDesign ?? null,
      thread_details: input.threadDetails ?? null,
      weaving_instructions: input.weavingInstructions,
      production_notes: input.productionNotes ?? null,
      is_active: input.isActive,
      created_by: ctx.actorId,
    })
    .select("id")
    .single();

  if (insertErr || !inserted) {
    return {
      ok: false,
      error: insertErr?.message ?? "Failed to create saree design.",
    };
  }

  const files = formData
    .getAll("referenceImages")
    .filter((item): item is File => item instanceof File);
  const imgResult = await uploadDesignImages(
    ctx.db,
    String(inserted.id),
    files
  );

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "SAREE_DESIGN_CREATED",
    entity_type: "saree_designs",
    entity_id: String(inserted.id),
    metadata: {
      design_code: input.designCode,
      saree_name: input.sareeName,
      images_uploaded: imgResult.uploadedCount,
    },
  });

  revalidatePath("/admin/designs");
  revalidatePath("/admin/assignments");

  return {
    ok: true,
    message: imgResult.warning
      ? `Design ${input.designCode} saved. ${imgResult.warning}`
      : `Saree design ${input.designCode} saved.`,
  };
}

export async function updateDesignAction(
  _prev: DesignActionResult,
  formData: FormData
): Promise<DesignActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = updateDesignSchema.safeParse({
    id: formData.get("id"),
    designCode: formData.get("designCode"),
    sareeName: formData.get("sareeName"),
    defaultCombinationId: formData.get("defaultCombinationId") || "",
    borderDesign: formData.get("borderDesign") || undefined,
    palluDesign: formData.get("palluDesign") || undefined,
    threadDetails: formData.get("threadDetails") || undefined,
    weavingInstructions: formData.get("weavingInstructions"),
    productionNotes: formData.get("productionNotes") || undefined,
    isActive: formData.get("isActive") === "on",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid design input.",
    };
  }

  const input = parsed.data;

  const { error: updateErr } = await ctx.db
    .from("saree_designs")
    .update({
      design_code: input.designCode,
      saree_name: input.sareeName,
      default_combination_id: input.defaultCombinationId || null,
      border_design: input.borderDesign ?? null,
      pallu_design: input.palluDesign ?? null,
      thread_details: input.threadDetails ?? null,
      weaving_instructions: input.weavingInstructions,
      production_notes: input.productionNotes ?? null,
      is_active: input.isActive,
    })
    .eq("id", input.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  const files = formData
    .getAll("referenceImages")
    .filter((item): item is File => item instanceof File);
  const imgResult = await uploadDesignImages(ctx.db, input.id, files);

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "SAREE_DESIGN_UPDATED",
    entity_type: "saree_designs",
    entity_id: input.id,
    metadata: {
      design_code: input.designCode,
      images_uploaded: imgResult.uploadedCount,
    },
  });

  revalidatePath("/admin/designs");
  revalidatePath("/admin/assignments");

  return {
    ok: true,
    message: imgResult.warning
      ? `Design updated. ${imgResult.warning}`
      : `Saree design ${input.designCode} updated.`,
  };
}

export async function toggleDesignStatusAction(
  designId: string,
  nextActive: boolean
): Promise<DesignActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const { error } = await ctx.db
    .from("saree_designs")
    .update({ is_active: nextActive })
    .eq("id", designId);

  if (error) {
    return { ok: false, error: error.message };
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: nextActive ? "SAREE_DESIGN_ACTIVATED" : "SAREE_DESIGN_DEACTIVATED",
    entity_type: "saree_designs",
    entity_id: designId,
    metadata: { is_active: nextActive },
  });

  revalidatePath("/admin/designs");
  revalidatePath("/admin/assignments");

  return {
    ok: true,
    message: nextActive ? "Design marked Active." : "Design marked Inactive.",
  };
}

export async function deleteDesignImageAction(
  imageId: string,
  storagePath: string
): Promise<DesignActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  await ctx.db.storage.from("reference-images").remove([storagePath]);
  const { error } = await ctx.db
    .from("saree_reference_images")
    .delete()
    .eq("id", imageId);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath("/admin/designs");
  return { ok: true, message: "Design reference image removed." };
}
