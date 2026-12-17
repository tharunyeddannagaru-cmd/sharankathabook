import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth/session";
import {
  completeAssignmentSchema,
  executeCompleteAndAutoAssign,
} from "@/lib/engine/autoAssign";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
      { error: "Only assigned workers can submit completion." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = completeAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Database connection unavailable." },
      { status: 503 }
    );
  }

  const { data: workerRow } = await supabase
    .from("workers")
    .select("id, is_active")
    .eq("profile_id", session.profile.id)
    .maybeSingle();

  if (!workerRow || !workerRow.is_active) {
    return NextResponse.json(
      { error: "Active worker record not found." },
      { status: 403 }
    );
  }

  const result = await executeCompleteAndAutoAssign({
    assignmentId: parsed.data.assignmentId,
    workerId: String(workerRow.id),
    photoId: parsed.data.photoId,
    idempotencyKey: parsed.data.idempotencyKey,
    actorId: session.profile.id,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json(result);
}
