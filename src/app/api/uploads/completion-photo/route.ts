import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionContext } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const EXT_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  const session = await getSessionContext();

  if (!session.configured) {
    return NextResponse.json(
      { error: "Supabase is not configured yet (Phase 11)." },
      { status: 503 }
    );
  }

  if (!session.profile || !session.profile.isActive) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (session.profile.role !== "worker") {
    return NextResponse.json(
      { error: "Only assigned workers can upload completion photographs." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart form data." },
      { status: 400 }
    );
  }

  const assignmentIdRaw = formData.get("assignmentId");
  const parsedId = z.string().uuid().safeParse(assignmentIdRaw);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "Valid assignmentId is required." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "A valid completion photograph is required." },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPG, PNG, and WEBP photographs are supported." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Completion photograph exceeds the 10 MB size limit." },
      { status: 400 }
    );
  }

  const serverClient = await createServerSupabaseClient();
  const adminClient = createAdminSupabaseClient();
  const db = adminClient ?? serverClient;

  if (!db) {
    return NextResponse.json(
      { error: "Database connection unavailable." },
      { status: 503 }
    );
  }

  const { data: workerRow } = await db
    .from("workers")
    .select("id, is_active")
    .eq("profile_id", session.profile.id)
    .maybeSingle();

  if (!workerRow || !workerRow.is_active) {
    return NextResponse.json(
      { error: "Active worker account not found." },
      { status: 403 }
    );
  }

  const workerId = String(workerRow.id);
  const assignmentId = parsedId.data;

  // Enforce strict worker ownership and active status before accepting photo
  const { data: assignmentRow } = await db
    .from("assignments")
    .select("id, status")
    .eq("id", assignmentId)
    .eq("worker_id", workerId)
    .maybeSingle();

  if (!assignmentRow) {
    return NextResponse.json(
      { error: "Assignment not found for your worker account." },
      { status: 404 }
    );
  }

  if (assignmentRow.status !== "IN PROGRESS") {
    return NextResponse.json(
      {
        error: `Completion photo can only be uploaded while weaving is IN PROGRESS (current: ${assignmentRow.status}).`,
      },
      { status: 400 }
    );
  }

  const ext = EXT_MAP[file.type] ?? "jpg";
  const storagePath = `${workerId}/${assignmentId}/${Date.now()}.${ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  const { error: uploadErr } = await db.storage
    .from("completion-photos")
    .upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `Photo upload failed: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const { data: photoRow, error: insertErr } = await db
    .from("completion_photos")
    .insert({
      assignment_id: assignmentId,
      worker_id: workerId,
      storage_bucket: "completion-photos",
      storage_path: storagePath,
      mime_type: file.type,
      file_size_bytes: file.size,
      uploaded_by: session.profile.id,
    })
    .select("id, storage_path")
    .single();

  if (insertErr || !photoRow) {
    await db.storage.from("completion-photos").remove([storagePath]);
    return NextResponse.json(
      { error: insertErr?.message ?? "Failed to record completion photo." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    photoId: String(photoRow.id),
    storagePath: String(photoRow.storage_path),
  });
}
