import crypto from "crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { DeliveryStatus } from "@/types/domain";

/**
 * Meta WhatsApp Business Cloud API webhook verification (GET)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  if (!expectedToken) {
    return NextResponse.json(
      { error: "Webhook verify token not configured." },
      { status: 503 }
    );
  }

  if (mode === "subscribe" && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }

  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return process.env.NODE_ENV !== "production";
  }

  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }

  const providedHex = signatureHeader.slice("sha256=".length);
  const expectedHex = crypto
    .createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  const a = Buffer.from(providedHex, "hex");
  const b = Buffer.from(expectedHex, "hex");
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

const META_STATUS_MAP: Record<string, DeliveryStatus> = {
  sent: "SENT",
  delivered: "DELIVERED",
  read: "READ",
  failed: "FAILED",
};

/**
 * Meta WhatsApp delivery status webhook (POST)
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-hub-signature-256");

  if (!verifyMetaSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return NextResponse.json({ received: true, persisted: false });
  }

  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  for (const entry of entries) {
    if (!entry || typeof entry !== "object") continue;
    const changes = Array.isArray((entry as { changes?: unknown[] }).changes)
      ? (entry as { changes: unknown[] }).changes
      : [];

    for (const change of changes) {
      if (!change || typeof change !== "object") continue;
      const value = (change as { value?: Record<string, unknown> }).value;
      if (!value || !Array.isArray(value.statuses)) continue;

      for (const statusItem of value.statuses) {
        if (!statusItem || typeof statusItem !== "object") continue;
        const st = statusItem as {
          id?: string;
          status?: string;
          errors?: Array<{ title?: string; message?: string }>;
        };
        if (!st.id || !st.status) continue;

        const mappedStatus = META_STATUS_MAP[st.status];
        if (!mappedStatus) continue;

        const errText =
          mappedStatus === "FAILED"
            ? st.errors?.[0]?.message ||
              st.errors?.[0]?.title ||
              "Meta reported message delivery failure."
            : null;

        await adminClient
          .from("notification_logs")
          .update({
            delivery_status: mappedStatus,
            ...(errText ? { error_message: errText } : {}),
          })
          .eq("provider_message_id", st.id);
      }
    }
  }

  return NextResponse.json({ received: true });
}
