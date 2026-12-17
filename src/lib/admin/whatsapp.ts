import {
  createServerSupabaseClient,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  getWhatsAppTemplateConfig,
  isWhatsAppApiConfigured,
} from "@/lib/whatsapp/client";
import type { DeliveryStatus } from "@/types/domain";

export interface WhatsappLogItem {
  id: string;
  templateName: string;
  recipientPhone: string;
  deliveryStatus: DeliveryStatus;
  attemptCount: number;
  providerMessageId: string | null;
  errorMessage: string | null;
  nextRetryAt: string | null;
  createdAt: string;
}

export interface WhatsappWorkerConsent {
  workerId: string;
  workerCode: string;
  workerName: string;
  loomNumber: string;
  phoneE164: string | null;
  whatsappOptIn: boolean;
}

export interface AdminWhatsappData {
  configured: boolean;
  apiCredentialsConfigured: boolean;
  whatsappEnabledInSettings: boolean;
  adminAlertPhoneConfigured: boolean;
  templates: ReturnType<typeof getWhatsAppTemplateConfig>;
  logs: WhatsappLogItem[];
  workers: WhatsappWorkerConsent[];
}

export async function getAdminWhatsappData(): Promise<AdminWhatsappData> {
  const configured = isSupabaseServerConfigured();
  const apiCredentialsConfigured = isWhatsAppApiConfigured();
  const adminAlertPhoneConfigured = Boolean(
    process.env.WHATSAPP_ADMIN_ALERT_PHONE
  );
  const templates = getWhatsAppTemplateConfig();

  if (!configured) {
    return {
      configured: false,
      apiCredentialsConfigured,
      whatsappEnabledInSettings: false,
      adminAlertPhoneConfigured,
      templates,
      logs: [],
      workers: [],
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      configured: false,
      apiCredentialsConfigured,
      whatsappEnabledInSettings: false,
      adminAlertPhoneConfigured,
      templates,
      logs: [],
      workers: [],
    };
  }

  const [settingsRes, logsRes, workersRes] = await Promise.all([
    supabase
      .from("admin_settings")
      .select("whatsapp_enabled")
      .limit(1)
      .maybeSingle(),
    supabase
      .from("notification_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("workers")
      .select(
        "id, worker_code, loom_number, phone_e164, whatsapp_opt_in, profiles(full_name)"
      )
      .order("worker_code", { ascending: true }),
  ]);

  const logs: WhatsappLogItem[] = (logsRes.data ?? []).map((l) => ({
    id: String(l.id),
    templateName: String(l.template_name),
    recipientPhone: String(l.recipient_phone),
    deliveryStatus: String(l.delivery_status) as DeliveryStatus,
    attemptCount: Number(l.attempt_count ?? 0),
    providerMessageId: l.provider_message_id
      ? String(l.provider_message_id)
      : null,
    errorMessage: l.error_message ? String(l.error_message) : null,
    nextRetryAt: l.next_retry_at ? String(l.next_retry_at) : null,
    createdAt: String(l.created_at),
  }));

  const workers: WhatsappWorkerConsent[] = (workersRes.data ?? []).map((w) => {
    const profRaw = Array.isArray(w.profiles) ? w.profiles[0] : w.profiles;
    const workerName =
      profRaw && typeof profRaw === "object" && "full_name" in profRaw
        ? String(profRaw.full_name)
        : String(w.worker_code);

    return {
      workerId: String(w.id),
      workerCode: String(w.worker_code),
      workerName,
      loomNumber: String(w.loom_number),
      phoneE164: w.phone_e164 ? String(w.phone_e164) : null,
      whatsappOptIn: Boolean(w.whatsapp_opt_in),
    };
  });

  return {
    configured: true,
    apiCredentialsConfigured,
    whatsappEnabledInSettings: Boolean(settingsRes.data?.whatsapp_enabled),
    adminAlertPhoneConfigured,
    templates,
    logs,
    workers,
  };
}
