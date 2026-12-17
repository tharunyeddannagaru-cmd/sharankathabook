import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  getWhatsAppTemplateConfig,
  isWhatsAppApiConfigured,
  sendWhatsAppTemplateMessage,
} from "@/lib/whatsapp/client";

export interface DispatchSummary {
  processed: number;
  sent: number;
  failed: number;
}

function computeNextRetryAt(attemptCount: number): string {
  const delayMinutes = Math.min(60, Math.pow(2, Math.max(0, attemptCount)));
  return new Date(Date.now() + delayMinutes * 60_000).toISOString();
}

function buildTemplateParameters(
  templateName: string,
  payload: Record<string, unknown>
): string[] {
  const templates = getWhatsAppTemplateConfig();

  if (templateName === templates.newAssignmentTemplate || templateName === "worker_new_assignment") {
    return [
      String(payload.worker_name ?? "Worker"),
      String(payload.assignment_code ?? "PL-000"),
      String(payload.design_name ?? "Saree Design"),
      String(payload.body_colour ?? "Assigned Body"),
      String(payload.border_colour ?? "Assigned Border"),
    ];
  }

  if (templateName === templates.nextAssignmentTemplate || templateName === "worker_next_assignment") {
    return [
      String(payload.worker_name ?? "Worker"),
      String(payload.assignment_code ?? "PL-000"),
      String(payload.design_name ?? "Next Saree Design"),
    ];
  }

  if (templateName === templates.adminCompletionTemplate || templateName === "admin_completion_update") {
    return [
      String(payload.worker_name ?? "Worker"),
      String(payload.assignment_code ?? "PL-000"),
      String(payload.completed_at ?? new Date().toLocaleString("en-IN")),
    ];
  }

  return Object.values(payload).map((v) => String(v ?? ""));
}

export async function dispatchNotificationLogById(
  logId: string
): Promise<{ ok: boolean; error?: string }> {
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return { ok: false, error: "SUPABASE_SERVICE_ROLE_KEY not configured." };
  }

  const [{ data: logRow }, { data: settings }] = await Promise.all([
    adminClient
      .from("notification_logs")
      .select("*")
      .eq("id", logId)
      .maybeSingle(),
    adminClient
      .from("admin_settings")
      .select("whatsapp_enabled, max_whatsapp_retries")
      .limit(1)
      .maybeSingle(),
  ]);

  if (!logRow) {
    return { ok: false, error: "Notification log record not found." };
  }

  const whatsappEnabled = settings ? Boolean(settings.whatsapp_enabled) : false;
  if (!whatsappEnabled) {
    return {
      ok: false,
      error: "WhatsApp notifications are currently disabled in Admin Settings.",
    };
  }

  if (!isWhatsAppApiConfigured()) {
    await adminClient
      .from("notification_logs")
      .update({
        delivery_status: "FAILED",
        attempt_count: Number(logRow.attempt_count ?? 0) + 1,
        next_retry_at: computeNextRetryAt(Number(logRow.attempt_count ?? 0) + 1),
        error_message: "Meta WhatsApp API credentials missing in environment.",
      })
      .eq("id", logId);

    return {
      ok: false,
      error: "Meta WhatsApp API credentials missing in environment.",
    };
  }

  // Enforce worker opt-in consent for worker-directed templates
  if (
    logRow.worker_id &&
    logRow.template_name !== "admin_completion_update" &&
    logRow.template_name !== getWhatsAppTemplateConfig().adminCompletionTemplate
  ) {
    const { data: worker } = await adminClient
      .from("workers")
      .select("whatsapp_opt_in")
      .eq("id", logRow.worker_id)
      .maybeSingle();

    if (!worker?.whatsapp_opt_in) {
      await adminClient
        .from("notification_logs")
        .update({
          delivery_status: "FAILED",
          error_message: "Worker has not opted in to WhatsApp notifications.",
        })
        .eq("id", logId);

      return {
        ok: false,
        error: "Worker has not opted in to WhatsApp notifications.",
      };
    }
  }

  const payload =
    logRow.payload && typeof logRow.payload === "object"
      ? (logRow.payload as Record<string, unknown>)
      : {};
  const bodyParameters = buildTemplateParameters(
    String(logRow.template_name),
    payload
  );

  const attemptCount = Number(logRow.attempt_count ?? 0) + 1;

  const result = await sendWhatsAppTemplateMessage({
    toPhoneE164: String(logRow.recipient_phone),
    templateName: String(logRow.template_name),
    bodyParameters,
  });

  if (result.ok) {
    await adminClient
      .from("notification_logs")
      .update({
        delivery_status: "SENT",
        provider_message_id: result.providerMessageId ?? null,
        attempt_count: attemptCount,
        next_retry_at: null,
        error_message: null,
      })
      .eq("id", logId);

    return { ok: true };
  }

  await adminClient
    .from("notification_logs")
    .update({
      delivery_status: "FAILED",
      attempt_count: attemptCount,
      next_retry_at: computeNextRetryAt(attemptCount),
      error_message: result.errorMessage ?? "WhatsApp send failed.",
    })
    .eq("id", logId);

  return { ok: false, error: result.errorMessage };
}

export async function dispatchPendingAndRetryableNotifications(): Promise<DispatchSummary> {
  const adminClient = createAdminSupabaseClient();
  if (!adminClient) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  const { data: settings } = await adminClient
    .from("admin_settings")
    .select("whatsapp_enabled, max_whatsapp_retries")
    .limit(1)
    .maybeSingle();

  if (!settings?.whatsapp_enabled) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  const maxRetries = Number(settings.max_whatsapp_retries ?? 3);

  const { data: logs } = await adminClient
    .from("notification_logs")
    .select("id, delivery_status, attempt_count, next_retry_at")
    .in("delivery_status", ["PENDING", "FAILED"])
    .lt("attempt_count", maxRetries + 1)
    .order("created_at", { ascending: true })
    .limit(25);

  if (!logs || logs.length === 0) {
    return { processed: 0, sent: 0, failed: 0 };
  }

  const now = Date.now();
  let sent = 0;
  let failed = 0;

  for (const log of logs) {
    if (
      log.delivery_status === "FAILED" &&
      log.next_retry_at &&
      new Date(String(log.next_retry_at)).getTime() > now
    ) {
      continue;
    }

    const res = await dispatchNotificationLogById(String(log.id));
    if (res.ok) {
      sent++;
    } else {
      failed++;
    }
  }

  return { processed: sent + failed, sent, failed };
}
