"use server";

import { revalidatePath } from "next/cache";
import { getSessionContext } from "@/lib/auth/session";
import {
  combinationBaseSchema,
  updateCombinationSchema,
} from "@/lib/admin/combinations-schema";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface CombinationActionResult {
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
        "Supabase is not configured. Configure .env.local in Phase 11 before saving combinations.",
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

function parseThreadsFromForm(raw: FormDataEntryValue | null) {
  if (!raw || typeof raw !== "string" || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function uploadReferenceImages(
  db: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>,
  combinationId: string,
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
        warning: `Skipped "${file.name}": exceeds 10 MB size limit.`,
      };
    }

    const safeExt = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const storagePath = `combinations/${combinationId}/${Date.now()}-${i}.${safeExt}`;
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
        warning: `Image upload failed (${uploadErr.message}). Ensure "reference-images" bucket exists (Phase 11).`,
      };
    }

    const { error: rowErr } = await db.from("saree_reference_images").insert({
      combination_id: combinationId,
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

export async function createCombinationAction(
  _prev: CombinationActionResult,
  formData: FormData
): Promise<CombinationActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = combinationBaseSchema.safeParse({
    combinationCode: formData.get("combinationCode"),
    name: formData.get("name"),
    bodyColourName: formData.get("bodyColourName"),
    bodyColourHex: formData.get("bodyColourHex"),
    borderColourName: formData.get("borderColourName"),
    borderColourHex: formData.get("borderColourHex"),
    palluColourName: formData.get("palluColourName"),
    palluColourHex: formData.get("palluColourHex"),
    additionalThreads: parseThreadsFromForm(formData.get("additionalThreads")),
    weavingInstructions: formData.get("weavingInstructions"),
    productionNotes: formData.get("productionNotes") || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid combination fields.",
    };
  }

  const input = parsed.data;

  const { data: inserted, error: insertError } = await ctx.db
    .from("colour_combinations")
    .insert({
      combination_code: input.combinationCode,
      name: input.name,
      body_colour_name: input.bodyColourName,
      body_colour_hex: input.bodyColourHex,
      border_colour_name: input.borderColourName,
      border_colour_hex: input.borderColourHex,
      pallu_colour_name: input.palluColourName,
      pallu_colour_hex: input.palluColourHex,
      additional_threads: input.additionalThreads,
      weaving_instructions: input.weavingInstructions,
      production_notes: input.productionNotes ?? null,
      created_by: ctx.actorId,
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    return {
      ok: false,
      error: insertError?.message ?? "Failed to create colour combination.",
    };
  }

  const files = formData
    .getAll("referenceImages")
    .filter((item): item is File => item instanceof File);
  const imgResult = await uploadReferenceImages(
    ctx.db,
    String(inserted.id),
    files
  );

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "COMBINATION_CREATED",
    entity_type: "colour_combinations",
    entity_id: String(inserted.id),
    metadata: {
      combination_code: input.combinationCode,
      name: input.name,
      images_uploaded: imgResult.uploadedCount,
    },
  });

  revalidatePath("/admin/combinations");
  revalidatePath("/admin/designs");
  revalidatePath("/admin/assignments");

  return {
    ok: true,
    message: imgResult.warning
      ? `Combination ${input.combinationCode} created. ${imgResult.warning}`
      : `Colour combination ${input.combinationCode} created.`,
  };
}

export async function updateCombinationAction(
  _prev: CombinationActionResult,
  formData: FormData
): Promise<CombinationActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const parsed = updateCombinationSchema.safeParse({
    id: formData.get("id"),
    combinationCode: formData.get("combinationCode"),
    name: formData.get("name"),
    bodyColourName: formData.get("bodyColourName"),
    bodyColourHex: formData.get("bodyColourHex"),
    borderColourName: formData.get("borderColourName"),
    borderColourHex: formData.get("borderColourHex"),
    palluColourName: formData.get("palluColourName"),
    palluColourHex: formData.get("palluColourHex"),
    additionalThreads: parseThreadsFromForm(formData.get("additionalThreads")),
    weavingInstructions: formData.get("weavingInstructions"),
    productionNotes: formData.get("productionNotes") || undefined,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid combination fields.",
    };
  }

  const input = parsed.data;

  const { error: updateErr } = await ctx.db
    .from("colour_combinations")
    .update({
      combination_code: input.combinationCode,
      name: input.name,
      body_colour_name: input.bodyColourName,
      body_colour_hex: input.bodyColourHex,
      border_colour_name: input.borderColourName,
      border_colour_hex: input.borderColourHex,
      pallu_colour_name: input.palluColourName,
      pallu_colour_hex: input.palluColourHex,
      additional_threads: input.additionalThreads,
      weaving_instructions: input.weavingInstructions,
      production_notes: input.productionNotes ?? null,
    })
    .eq("id", input.id);

  if (updateErr) {
    return { ok: false, error: updateErr.message };
  }

  const files = formData
    .getAll("referenceImages")
    .filter((item): item is File => item instanceof File);
  const imgResult = await uploadReferenceImages(ctx.db, input.id, files);

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "COMBINATION_UPDATED",
    entity_type: "colour_combinations",
    entity_id: input.id,
    metadata: {
      combination_code: input.combinationCode,
      images_uploaded: imgResult.uploadedCount,
    },
  });

  revalidatePath("/admin/combinations");
  revalidatePath("/admin/designs");
  revalidatePath("/admin/assignments");

  return {
    ok: true,
    message: imgResult.warning
      ? `Combination updated. ${imgResult.warning}`
      : `Colour combination ${input.combinationCode} updated.`,
  };
}

export async function deleteCombinationAction(
  combinationId: string
): Promise<CombinationActionResult> {
  const ctx = await ensureAdminContext();
  if (!ctx.ok) return { ok: false, error: ctx.error };

  const [{ count: designCount }, { count: assignmentCount }] = await Promise.all(
    [
      ctx.db
        .from("saree_designs")
        .select("id", { count: "exact", head: true })
        .eq("default_combination_id", combinationId),
      ctx.db
        .from("assignments")
        .select("id", { count: "exact", head: true })
        .eq("combination_id", combinationId),
    ]
  );

  if ((designCount ?? 0) > 0 || (assignmentCount ?? 0) > 0) {
    return {
      ok: false,
      error:
        "Cannot delete: this colour combination is used by existing saree designs or assignments.",
    };
  }

  const { data: imgs } = await ctx.db
    .from("saree_reference_images")
    .select("storage_path")
    .eq("combination_id", combinationId);

  const paths = (imgs ?? []).map((i) => String(i.storage_path));
  if (paths.length > 0) {
    await ctx.db.storage.from("reference-images").remove(paths);
  }

  await ctx.db
    .from("saree_reference_images")
    .delete()
    .eq("combination_id", combinationId);

  const { error: delErr } = await ctx.db
    .from("colour_combinations")
    .delete()
    .eq("id", combinationId);

  if (delErr) {
    return { ok: false, error: delErr.message };
  }

  await ctx.db.from("audit_logs").insert({
    actor_id: ctx.actorId,
    actor_role: "admin",
    action: "COMBINATION_DELETED",
    entity_type: "colour_combinations",
    entity_id: combinationId,
    metadata: {},
  });

  revalidatePath("/admin/combinations");
  return { ok: true, message: "Unused colour combination deleted." };
}

export async function deleteCombinationImageAction(
  imageId: string,
  storagePath: string
): Promise<CombinationActionResult> {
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

  revalidatePath("/admin/combinations");
  return { ok: true, message: "Reference image removed." };
}
